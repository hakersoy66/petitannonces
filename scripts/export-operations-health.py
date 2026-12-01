#!/usr/bin/env python3
"""Read-only allowlisted timer observation; publish bounded, non-secret health metadata."""
import json, os, subprocess, tempfile, time
from pathlib import Path
from datetime import datetime, timezone, timedelta
from zoneinfo import ZoneInfo
from grp import getgrnam
OUT=Path('/var/www/petitannonces/recovery-health/operations-summary.json')
EXPECTED={'buyer-protection-sweep':45,'engagement-alerts':150,'lifecycle-marketing':1800,'local-vault':1800,'media-inventory':1800,'payout-sweep':45,'recovery-health':45,'recovery-snapshot':360,'restore-drill':57600,'shipping-reminder-sweep':150,'support-autoclose':150,'task-automation':45,'visual-ai-index':45,'visual-index':45,'visual-moderation':90}
OPTIONAL=['backup','db-backup','offsite-backup','recovery-offsite-drive','recovery-cert']
def props(unit,fields):
    try:
        p=subprocess.run(['systemctl','show','--timestamp=unix',unit,*sum([['-p',f] for f in fields],[])],capture_output=True,text=True,timeout=4)
        return dict(x.split('=',1) for x in p.stdout.splitlines() if '=' in x) if p.returncode==0 else {}
    except (OSError,subprocess.TimeoutExpired):return {}
def timestamp(v):
    try:
        if v.startswith('@'):return datetime.fromtimestamp(float(v[1:]),timezone.utc)
        # timer properties keep human-readable local time on this systemd version.
        return datetime.strptime(' '.join(v.split()[1:3]),'%Y-%m-%d %H:%M:%S').replace(tzinfo=ZoneInfo('Europe/Paris')).astimezone(timezone.utc)
    except (ValueError,TypeError,AttributeError,OverflowError):return None
def monotonic_next(unit):
    # systemd exposes the monotonic deadline as integer microseconds over D-Bus.
    path='/org/freedesktop/systemd1/unit/'+''.join(c if c.isascii() and c.isalnum() else '_%02x'%ord(c) for c in unit)
    try:
        p=subprocess.run(['busctl','get-property','org.freedesktop.systemd1',path,'org.freedesktop.systemd1.Timer','NextElapseUSecMonotonic'],capture_output=True,text=True,timeout=4)
        kind,value=p.stdout.strip().split()
        micros=int(value)
        if p.returncode!=0 or kind!='t' or micros<=0 or micros>=2**63:return None
        delta=micros/1000000-time.clock_gettime(time.CLOCK_MONOTONIC)
        return datetime.now(timezone.utc)+timedelta(seconds=delta)
    except (OSError,ValueError,OverflowError,subprocess.TimeoutExpired):return None
def iso(v):return v.isoformat() if v else None
def read_json(path):
    try:return json.loads(path.read_text())
    except (OSError,ValueError):return {}
def collect(now):
    rows=[]
    for name in [*EXPECTED,*OPTIONAL]:
        prefix='petitannonces-'+name
        t=props(prefix+'.timer',['LoadState','ActiveState','UnitFileState','LastTriggerUSec','NextElapseUSecRealtime'])
        s=props(prefix+'.service',['LoadState','ActiveState','Result','ExecMainExitTimestamp','ExecMainStartTimestamp','ExecMainStatus'])
        last=timestamp(t.get('LastTriggerUSec',''));nxt=timestamp(t.get('NextElapseUSecRealtime',''));finished=timestamp(s.get('ExecMainExitTimestamp',''))
        if not nxt and t.get('ActiveState')=='active':nxt=monotonic_next(prefix+'.timer')
        expected=name in EXPECTED
        state='UNKNOWN'
        if t.get('LoadState')=='loaded' and s.get('LoadState')=='loaded':
            if t.get('ActiveState')!='active':state='STOPPED' if expected else 'OPTIONAL_DISABLED'
            elif s.get('ActiveState') in ('active','activating','reloading'):state='RUNNING'
            elif s.get('Result') not in ('success',''):state='FAILED'
            elif not last or not finished or not nxt:state='UNKNOWN'
            elif (now-last).total_seconds()>EXPECTED.get(name,1800)*60 or (now-nxt).total_seconds()>300:state='LATE'
            elif s.get('Result')=='success' and s.get('ExecMainStatus')=='0':state='OK'
        rows.append(dict(key=name,expected=expected,state=state,enabled=t.get('UnitFileState')=='enabled',lastTrigger=iso(last),nextRun=iso(nxt),finishedAt=iso(finished),exitCode=int(s['ExecMainStatus']) if s.get('ExecMainStatus','').isdigit() else None))
    return rows
def main():
    now=datetime.now(timezone.utc);rows=collect(now)
    mem={}
    for line in Path('/proc/meminfo').read_text().splitlines():
        if line.startswith(('MemTotal:','MemAvailable:')):mem[line.split(':')[0]]=int(line.split()[1])*1024
    fs=os.statvfs('/var/www/petitannonces');total=fs.f_blocks*fs.f_frsize;available=fs.f_bavail*fs.f_frsize
    recovery=read_json(OUT.parent/'recovery-summary.json')
    offsite=recovery.get('offsite',{})
    offdate=timestamp('') # parse ISO separately
    try:offdate=datetime.fromisoformat(offsite.get('completedAt','').replace('Z','+00:00'))
    except (ValueError,AttributeError,TypeError):pass
    remote_fresh=bool(offsite.get('ok') is True and offdate and -60<=(now-offdate).total_seconds()<=108000)
    issues=sum(x['expected'] and x['state'] not in ('OK','RUNNING') for x in rows)
    day=now.astimezone(ZoneInfo('Europe/Paris')).date().isoformat()
    old=read_json(OUT);history=old.get('daily',[]) if old.get('collectorVersion')==2 else []
    if not isinstance(history,list):history=[]
    previous=next((x for x in history if isinstance(x,dict) and x.get('day')==day),{})
    sample=dict(day=day,observedAt=now.isoformat(),samples=int(previous.get('samples',0))+1,issues=issues,maxIssues=max(issues,int(previous.get('maxIssues',0))),diskAvailableBytes=available,memoryAvailableBytes=mem.get('MemAvailable'),remoteFresh=remote_fresh)
    history=[x for x in history if isinstance(x,dict) and isinstance(x.get('day'),str) and x['day']<day]+[sample]
    payload=dict(collectorVersion=2,generatedAt=now.isoformat(),timers=rows,host=dict(memoryTotalBytes=mem.get('MemTotal'),memoryAvailableBytes=mem.get('MemAvailable'),diskTotalBytes=total,diskAvailableBytes=available,load1=os.getloadavg()[0]),daily=sorted(history,key=lambda x:x['day'])[-30:])
    fd,tmp=tempfile.mkstemp(prefix='.operations-',dir=OUT.parent)
    try:
        with os.fdopen(fd,'w') as f:json.dump(payload,f,allow_nan=False)
        os.chown(tmp,0,getgrnam('petitannonces').gr_gid);os.chmod(tmp,0o640);os.replace(tmp,OUT)
    finally:
        if os.path.exists(tmp):os.unlink(tmp)
if __name__=='__main__':main()
