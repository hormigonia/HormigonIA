import { createClient } from '@supabase/supabase-js';

// Retrieve environment variables with fallback support for static local files
let supabaseUrl = '';
let supabaseAnonKey = '';

// 1. Check if running under Vite/bundler
try {
    if (typeof import.meta !== 'undefined' && import.meta.env) {
        supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
        supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
    }
} catch (e) {
    // Suppress reference error if import.meta is not supported
}

const hasWindow = typeof window !== 'undefined';
const hasStorage = typeof localStorage !== 'undefined';

export const PRODUCTION_OAUTH_HOSTS = new Set([
    'hormigonia.com',
    'www.hormigonia.com'
]);

const OAUTH_SENSITIVE_KEYS = new Set([
    'access_token',
    'refresh_token',
    'expires_in',
    'expires_at',
    'provider_token',
    'provider_refresh_token',
    'token_type',
    'type',
    'error',
    'error_code',
    'error_description'
]);

/**
 * Normaliza la URL de redirección OAuth según el origen activo.
 * - En dominios de producción conocidos fuerza HTTPS y preserva www / apex exacto.
 * - Nunca hardcodea orígenes locales de desarrollo ni puertos fijos.
 */
export function resolveOAuthRedirectUrl(locationLike = (hasWindow ? window.location : null)) {
    if (!locationLike) return undefined;
    const raw = locationLike.href || locationLike.origin || '';
    if (!raw || raw === 'null') return undefined;
    try {
        const url = new URL(raw);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
        const host = url.hostname.toLowerCase();
        if (!host) return undefined;
        if (PRODUCTION_OAUTH_HOSTS.has(host)) {
            return `https://${host}`;
        }
        return url.origin && url.origin !== 'null' ? url.origin.replace(/\/+$/, '') : undefined;
    } catch {
        return undefined;
    }
}

/**
 * Indica si la URL actual contiene parámetros de retorno de OAuth (implicit hash o PKCE code).
 */
export function hasOAuthCallbackParams(locationLike = (hasWindow ? window.location : null)) {
    if (!locationLike) return false;
    const hash = String(locationLike.hash || '').replace(/^#/, '');
    if (hash) {
        const hashParams = new URLSearchParams(hash);
        for (const key of ['access_token', 'refresh_token', 'provider_token', 'token_type', 'error_description']) {
            if (hashParams.has(key)) return true;
        }
    }
    const search = String(locationLike.search || '').replace(/^\?/, '');
    if (search) {
        const searchParams = new URLSearchParams(search);
        if (searchParams.has('code') && (searchParams.has('state') || searchParams.has('error'))) {
            return true;
        }
    }
    return false;
}

/**
 * Limpia tokens y parámetros sensibles de OAuth de la barra de direcciones sin recargar la página.
 */
export function scrubOAuthCallbackUrl(win = (hasWindow ? window : null)) {
    if (!win || !win.location || !win.history || typeof win.history.replaceState !== 'function') {
        return false;
    }
    const loc = win.location;
    let changed = false;

    let cleanHash = loc.hash || '';
    if (cleanHash.startsWith('#')) {
        const hashParams = new URLSearchParams(cleanHash.slice(1));
        let hasSensitiveHash = false;
        for (const key of OAUTH_SENSITIVE_KEYS) {
            if (hashParams.has(key)) {
                hasSensitiveHash = true;
                break;
            }
        }
        if (hasSensitiveHash) {
            cleanHash = '';
            changed = true;
        }
    }

    let cleanSearch = loc.search || '';
    if (cleanSearch.startsWith('?')) {
        const searchParams = new URLSearchParams(cleanSearch.slice(1));
        const hasOAuthCode = searchParams.has('code') && searchParams.has('state');
        if (hasOAuthCode || searchParams.has('error_description')) {
            ['code', 'state', 'error', 'error_code', 'error_description'].forEach((k) => {
                if (searchParams.has(k)) {
                    searchParams.delete(k);
                    changed = true;
                }
            });
            const qs = searchParams.toString();
            cleanSearch = qs ? `?${qs}` : '';
        }
    }

    if (!changed) return false;
    const cleanUrl = `${loc.pathname || '/'}${cleanSearch}${cleanHash}`;
    win.history.replaceState(null, win.document?.title || '', cleanUrl);
    return true;
}

// 2. Fallback to window globals or localStorage for build-free local testing
if (!supabaseUrl) {
    supabaseUrl = (hasWindow ? window.VITE_SUPABASE_URL : '') || (hasStorage ? localStorage.getItem("VITE_SUPABASE_URL") : '') || '';
}
if (!supabaseAnonKey) {
    supabaseAnonKey = (hasWindow ? window.VITE_SUPABASE_ANON_KEY : '') || (hasStorage ? localStorage.getItem("VITE_SUPABASE_ANON_KEY") : '') || '';
}

// Validate and clean config URL helper
function createSupabaseClient(url, key) {
    if (url && key && !url.startsWith("%") && !key.startsWith("%")) {
        let cleanUrl = url.trim();
        if (cleanUrl.endsWith('/')) {
            cleanUrl = cleanUrl.slice(0, -1);
        }
        if (cleanUrl.endsWith('/rest/v1')) {
            cleanUrl = cleanUrl.substring(0, cleanUrl.length - 8);
        }
        return createClient(cleanUrl, key, {
            auth: {
                detectSessionInUrl: true,
                persistSession: true,
                autoRefreshToken: true
            }
        });
    }
    return null;
}

let client = createSupabaseClient(supabaseUrl, supabaseAnonKey);
let configReadyPromise = null;

// 3. Asynchronous fallback fetch from backend API if not yet initialized
function initConfigAsync() {
    if (client || typeof window === 'undefined') return Promise.resolve(client);
    if (configReadyPromise) return configReadyPromise;
    configReadyPromise = fetch('/api/config')
        .then(res => res.ok ? res.json() : null)
        .then(config => {
            if (config && config.supabaseUrl && config.supabaseAnonKey) {
                const asyncClient = createSupabaseClient(config.supabaseUrl, config.supabaseAnonKey);
                if (asyncClient) {
                    supabase = asyncClient;
                    window.supabase = asyncClient;
                    return asyncClient;
                }
            }
            return supabase;
        })
        .catch(err => {
            console.warn("Could not fetch runtime config from API:", err);
            return supabase;
        });
    return configReadyPromise;
}

if (!client && typeof window !== 'undefined') {
    initConfigAsync();
}

export async function ensureSupabaseReady() {
    if (supabase) return supabase;
    return await initConfigAsync();
}

export let supabase = client;

/**
 * Registra un nuevo usuario en Supabase
 * @param {string} email 
 * @param {string} password 
 */
export async function signUp(email, password, role) {
    if (!supabase) throw new Error("Supabase client is not initialized.");
    const emailRedirectTo = resolveOAuthRedirectUrl();
    const options = {};
    if (role) options.data = { role };
    if (emailRedirectTo) options.emailRedirectTo = emailRedirectTo;
    const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: Object.keys(options).length > 0 ? options : undefined
    });
    if (error) throw error;
    return data;
}

/**
 * Inicia sesión de usuario con email/password
 * @param {string} email 
 * @param {string} password 
 */
export async function signIn(email, password) {
    if (!supabase) throw new Error("Supabase client is not initialized.");
    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
    });
    if (error) throw error;
    return data;
}

/**
 * Inicia sesión usando Google (OAuth)
 */
export async function signInWithGoogle() {
    if (!supabase) throw new Error("Supabase client is not initialized.");
    const redirectTo = resolveOAuthRedirectUrl();
    const options = redirectTo ? { redirectTo } : undefined;
    const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options
    });
    if (error) throw error;
    return data;
}

/**
 * Envía correo de recuperación de contraseña con redirectTo normalizado
 * @param {string} email
 */
export async function resetPasswordForEmail(email) {
    if (!supabase) throw new Error("Supabase client is not initialized.");
    const redirectTo = resolveOAuthRedirectUrl();
    const options = redirectTo ? { redirectTo } : undefined;
    const { data, error } = await supabase.auth.resetPasswordForEmail(email, options);
    if (error) throw error;
    return data;
}


/**
 * Cierra la sesión activa
 */
export async function signOut() {
    if (!supabase) throw new Error("Supabase client is not initialized.");
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
}

/**
 * Obtiene la sesión actual
 */
export async function getSession() {
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error) return null;
    if ((data?.session?.access_token || data?.session?.user) && hasOAuthCallbackParams()) {
        scrubOAuthCallbackUrl();
    }
    return data.session;
}

/**
 * Suscribe un manejador para cambios en el estado de autenticación
 * @param {function} callback 
 */
export function onAuthStateChange(callback) {
    if (!supabase) return () => {};
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
        if ((session?.access_token || session?.user) && hasOAuthCallbackParams()) {
            scrubOAuthCallbackUrl();
        }
        callback(event, session);
    });
    return () => subscription.unsubscribe();
}

/**
 * Guarda una dosificación en la tabla saved_mixes
 * @param {Object} mixData 
 */
export async function saveConcreteMix(mixData) {
    if (!supabase) throw new Error("Supabase client is not initialized.");
    
    // Check authenticated user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) throw new Error("Debes iniciar sesión para guardar mezclas.");

    const { data, error } = await supabase
        .from('saved_mixes')
        .insert([
            {
                user_id: user.id,
                name: mixData.name,
                concrete_class: mixData.concrete_class,
                design_method: mixData.design_method,
                exposure_class: mixData.exposure_class,
                batch_volume: parseFloat(mixData.batch_volume),
                wc_ratio: parseFloat(mixData.wc_ratio),
                cement_base: parseFloat(mixData.cement_base),
                sieve_data: mixData.sieve_data,
                additives: mixData.additives,
                materials: mixData.materials
            }
        ])
        .select();

    if (error) throw error;
    return data;
}

/**
 * Obtiene todas las mezclas del usuario autenticado
 */
export async function getUserMixes() {
    if (!supabase) throw new Error("Supabase client is not initialized.");
    
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) throw new Error("Debes iniciar sesión para cargar mezclas.");

    const { data, error } = await supabase
        .from('saved_mixes')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
}

/**
 * Elimina una dosificación guardada
 * @param {string} mixId 
 */
export async function deleteMix(mixId) {
    if (!supabase) throw new Error("Supabase client is not initialized.");

    const { error } = await supabase
        .from('saved_mixes')
        .delete()
        .eq('id', mixId);

    if (error) throw error;
}

/**
 * Obtiene una dosificación específica por su ID
 * @param {string} mixId 
 */
export async function getMixById(mixId) {
    if (!supabase) throw new Error("Supabase client is not initialized.");

    const { data, error } = await supabase
        .from('saved_mixes')
        .select('*')
        .eq('id', mixId)
        .single();

    if (error) throw error;
    return data;
}

// Bind to window for standard scripts integration
if (hasWindow) {
    window.supabase = supabase;
    window.ensureSupabaseReady = ensureSupabaseReady;
    window.resolveOAuthRedirectUrl = resolveOAuthRedirectUrl;
    window.hasOAuthCallbackParams = hasOAuthCallbackParams;
    window.scrubOAuthCallbackUrl = scrubOAuthCallbackUrl;
    window.signUp = signUp;
    window.signIn = signIn;
    window.signInWithGoogle = signInWithGoogle;
    window.resetPasswordForEmail = resetPasswordForEmail;
    window.signOut = signOut;
    window.getSession = getSession;
    window.onAuthStateChange = onAuthStateChange;
    window.saveConcreteMix = saveConcreteMix;
    window.getUserMixes = getUserMixes;
    window.deleteMix = deleteMix;
    window.getMixById = getMixById;
}
