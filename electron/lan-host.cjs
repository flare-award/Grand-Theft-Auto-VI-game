const path = require('node:path');
const os = require('node:os');
const {pathToFileURL} = require('node:url');

// Adapter names vary by Windows configuration; Radmin's commonly used 26/8
// addresses are only a hint, never a guarantee.
function listAddresses(interfaces = os.networkInterfaces()) {
  const addresses = [], seen = new Set();
  for (const [name, entries] of Object.entries(interfaces)) for (const entry of entries || []) {
    if ((entry.family !== 'IPv4' && entry.family !== 4) || entry.internal || !entry.address || seen.has(entry.address)) continue;
    seen.add(entry.address);
    addresses.push({address: entry.address, name, radminHint: /radmin/i.test(name) || entry.address.startsWith('26.')});
  }
  return addresses.sort((a,b) => Number(b.radminHint)-Number(a.radminHint) || a.name.localeCompare(b.name));
}
function createLanHost({root=path.join(__dirname, '..'), getInterfaces=()=>os.networkInterfaces()} = {}) {
  let current = null, pending = Promise.resolve();
  const queue = fn => { const result = pending.then(fn); pending = result.catch(()=>{}); return result; };
  const info = () => ({port:current?.server.address()?.port || null, addresses:listAddresses(getInterfaces())});
  return {
    info,
    start: () => queue(async () => {
      if (current) return info();
      const {createCoopServer} = await import(pathToFileURL(path.join(root, 'server/coop-server.js')).href);
      const instance = createCoopServer({staticDir:path.join(root,'dist')});
      try {
        await new Promise((resolve,reject) => {
          instance.server.once('error',reject);
          instance.server.listen(0,'0.0.0.0',()=>{instance.server.removeListener('error',reject);resolve();});
        });
        current=instance;
        return info();
      } catch (error) { await instance.shutdown(); throw error; }
    }),
    stop: () => queue(async () => { if (!current) return; const instance=current; current=null; await instance.shutdown(); })
  };
}
module.exports={createLanHost,listAddresses};
