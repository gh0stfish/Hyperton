declare global { interface Window { supabase?: { createClient: (url: string, key: string, options?: unknown) => any } } }
const URL = "https://qcmevhlnsmjvtvnnzcxc.supabase.co";
const KEY = "sb_publishable_QCBr5IhW8bhaeIp4KG0Vkw_9VswUn7r";
let clientPromise: Promise<any> | null = null;
export function getFloatsClient(): Promise<any> {
  if (!clientPromise) clientPromise = new Promise((resolve, reject) => {
    if (window.supabase?.createClient) { resolve(window.supabase.createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })); return; }
    const existing = document.querySelector<HTMLScriptElement>('script[data-floats-supabase]');
    const script = existing || document.createElement("script");
    const finish = () => window.supabase?.createClient ? resolve(window.supabase.createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })) : reject(new Error("Could not load Floats authentication."));
    script.addEventListener("load", finish, { once: true });
    script.addEventListener("error", () => reject(new Error("Could not load Floats authentication.")), { once: true });
    if (!existing) { script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"; script.async = true; script.dataset.floatsSupabase = "true"; document.head.appendChild(script); }
  });
  return clientPromise;
}