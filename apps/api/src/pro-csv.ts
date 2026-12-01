export class CsvError extends Error{constructor(public code:string,public row?:number){super(code)}}
export function parseProfessionalCsv(input:string,limit=200):Record<string,string>[]{
 const s=input.replace(/^\uFEFF/,'');let quote=false,semi=0,comma=0;for(let i=0;i<s.length;i++){const c=s[i];if(c==='"'){if(quote&&s[i+1]==='"')i++;else quote=!quote}else if(!quote){if(c==='\n'||c==='\r')break;if(c===';')semi++;if(c===',')comma++}}
 const delimiter=semi>comma?';':',';const records:string[][]=[];let cells:string[]=[],field='',state:'start'|'plain'|'quoted'|'closed'='start';
 function pushField(){cells.push(field.trim());field='';state='start'}
 function pushRecord(){pushField();if(cells.some(Boolean)){records.push(cells);if(records.length>limit+1)throw new CsvError('csv_too_many_rows')}cells=[]}
 for(let i=0;i<s.length;i++){const c=s[i]!;if(state==='quoted'){if(c==='"'){if(s[i+1]==='"'){field+='"';i++}else state='closed'}else field+=c;continue}
 if(c===delimiter){pushField();continue}if(c==='\n'||c==='\r'){if(c==='\r'&&s[i+1]==='\n')i++;pushRecord();continue}
 if(state==='closed'){if(c===' '||c==='\t')continue;throw new CsvError('csv_invalid_quotes',records.length+1)}
 if(c==='"'){if(state==='plain'&&field.trim())throw new CsvError('csv_invalid_quotes',records.length+1);field='';state='quoted'}else{field+=c;state='plain'}}
 if(state==='quoted')throw new CsvError('csv_unclosed_quote',records.length+1);if(field||cells.length)pushRecord();
 if(records.length<2)throw new CsvError('csv_empty');const headers=records.shift()!.map(x=>x.toLowerCase());if(headers.some(x=>!x)||new Set(headers).size!==headers.length||!['category','title','description'].every(x=>headers.includes(x)))throw new CsvError('csv_invalid_headers',1);
 return records.map((r,i)=>{if(r.length!==headers.length)throw new CsvError('csv_column_count',i+2);return Object.fromEntries(headers.map((h,j)=>[h,r[j]!]))});
}
export function parseImportPrice(raw:unknown){if(raw==null||String(raw).trim()==='')return undefined;const s=String(raw).trim().replace(/\u00a0|\u202f| /g,'').replace(',','.');if(!/^\d+(?:\.\d{1,2})?$/.test(s))return null;const n=Math.round(Number(s)*100);return Number.isSafeInteger(n)&&n>=0&&n<=2147483647?n:null}
