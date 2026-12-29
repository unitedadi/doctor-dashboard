export function assertDoctorTestTargets(mode,env){
 if(!['development','staging','isolated'].includes(mode)&&!['staging/lifestyle-rx','lifestyle-rx-staging','codex/lrx-isolated-test-copy'].includes(env.VERCEL_GIT_COMMIT_REF))return;
 for(const target of[env.VITE_API_PROXY_TARGET,env.VITE_API_BASE?.startsWith('/')?undefined:env.VITE_API_BASE])if(target&&!['localhost','127.0.0.1','[::1]'].includes(new URL(target).hostname))throw Error('test_doctor_remote_backend_refused');
 if(!env.VITE_API_PROXY_TARGET&&!env.VITE_API_BASE)throw Error('test_doctor_backend_required');
}
