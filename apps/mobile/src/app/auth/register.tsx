import {useLocalSearchParams} from 'expo-router';
import {PwaAppShell} from '../../components/pwa-app-shell';

// The shared PWA owns account creation and the security challenge on both mobile platforms.
export default function RegisterScreen(){
  const {type,plan}=useLocalSearchParams<{type?:string;plan?:string}>();
  const q=new URLSearchParams();
  if(type==='pro')q.set('type','pro');
  if(typeof plan==='string'&&/^[A-Z0-9_-]{2,60}$/.test(plan))q.set('plan',plan);
  const search=q.toString();
  return <PwaAppShell initialPath={search?'/inscription?'+search:'/inscription'}/>;
}
