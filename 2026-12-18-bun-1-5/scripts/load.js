// Load: 64 concurrent keep-alive fetches for N seconds against the given port.
const [port, secs] = [process.argv[2], Number(process.argv[3] ?? 20)];
const end = Date.now() + secs * 1000; let n = 0;
await Promise.all(Array.from({ length: 64 }, async () => { while (Date.now() < end) { await (await fetch(`http://127.0.0.1:${port}/`)).text(); n++; } }));
console.log(n);
