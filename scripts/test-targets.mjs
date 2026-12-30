export function assertDoctorTestTargets(mode,env){
 if(!['development','staging','isolated'].includes(mode)&&!['staging/lifestyle-rx','lifestyle-rx-staging','codex/lrx-isolated-test-copy'].includes(env.VERCEL_GIT_COMMIT_REF))return;
 assertIsolatedEndpointOverrides(env);
 for(const target of[env.VITE_API_PROXY_TARGET,env.VITE_API_BASE?.startsWith('/')?undefined:env.VITE_API_BASE])if(target&&!['localhost','127.0.0.1','[::1]'].includes(new URL(target).hostname))throw Error('test_doctor_remote_backend_refused');
 if(!env.VITE_API_PROXY_TARGET&&!env.VITE_API_BASE)throw Error('test_doctor_backend_required');
}

// A hosted profile is not provisioned. Existing test profiles remain loopback-only.
function assertIsolatedEndpointOverrides(env){
 for(const[name,value]of Object.entries(env)){
  if(typeof value!=='string'||!/^\w[\w+.-]*:\/\//.test(value))continue;
  const u=new URL(value);
  const service=name!=='GITHUB_API_URL'&&/(BACKEND|API|CHECKOUT|PROVIDER|DATABASE|MONGO|STRIPE|ADYEN|TABBY|TAMARA|WEBHOOK)/i.test(name);
  const live=/(^|\.)dardoc\.(com|co)$/.test(u.hostname)||/(^|\.)(stripe\.com|adyenpayments\.com|tabby\.ai|tamara\.co)$/.test(u.hostname);
  if((service||live)&&(!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||u.username||u.password))throw Error('isolated_endpoint_override_refused');
 }
}
