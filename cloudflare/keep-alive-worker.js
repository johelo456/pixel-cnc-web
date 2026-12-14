/**
 * Cloudflare Worker — PIXEL CNC Static Assets + Keep-Alive Cron para Supabase
 *
 * - Los archivos estáticos de ./out (/, /admin, imágenes) se sirven directo desde
 *   el edge de Cloudflare (sin consumir ejecuciones del Worker).
 * - El Cron Trigger ("0 13 * /2 * *") envía una consulta mínima de solo lectura
 *   cada 2 días a Supabase para evitar que el plan gratuito pause la base de datos
 *   después de 7 días de inactividad.
 */
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },

  async scheduled(controller, env, ctx) {
    const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL;
    const supabaseKey =
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabaseKey) {
      console.warn(
        JSON.stringify({
          event: "supabase_keepalive_skipped",
          reason: "missing_runtime_variables",
          hint: "Agrega NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en Settings -> Variables and secrets (Runtime)",
          cron: controller.cron,
        }),
      );
      return;
    }

    const endpoint = `${supabaseUrl.replace(/\/$/, "")}/rest/v1/categories?select=name&limit=1`;

    ctx.waitUntil(
      (async () => {
        const startedAt = Date.now();
        try {
          const res = await fetch(endpoint, {
            method: "GET",
            headers: {
              apikey: supabaseKey,
              Authorization: `Bearer ${supabaseKey}`,
              Accept: "application/json",
            },
          });

          // Consumir el cuerpo brevemente para liberar la conexión en el runtime
          await res.text();

          console.log(
            JSON.stringify({
              event: "supabase_keepalive",
              ok: res.ok,
              status: res.status,
              durationMs: Date.now() - startedAt,
              cron: controller.cron,
            }),
          );
        } catch (err) {
          console.error(
            JSON.stringify({
              event: "supabase_keepalive_error",
              error: err instanceof Error ? err.message : String(err),
              durationMs: Date.now() - startedAt,
              cron: controller.cron,
            }),
          );
        }
      })(),
    );
  },
};
