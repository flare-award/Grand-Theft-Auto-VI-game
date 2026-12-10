import {createCoopServer} from './coop-server.js';
const port=Number(process.env.PORT)||3030;const {server}=createCoopServer();server.listen(port,'0.0.0.0',()=>console.log(`Neon Coast co-op listening on port ${port}`));
