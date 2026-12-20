// Minimal Bun.serve app for the idle-CPU claim. Prints its port.
const s = Bun.serve({ port: 0, fetch: () => new Response(JSON.stringify({ ok: true, t: Date.now() }), { headers: { "content-type": "application/json" } }) });
console.log(s.port);
