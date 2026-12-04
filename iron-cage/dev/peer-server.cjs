// Local PeerJS signaling server for testing online play without the public 0.peerjs.com.
// setup:  npm i --no-save peer
// run:    node dev/peer-server.cjs
// then open the game with  ?peerhost=127.0.0.1&peerport=9000&peerpath=/ic  (both players), or run dev/online.cjs.
const {PeerServer} = require('peer');
PeerServer({port: 9000, host: '127.0.0.1', path: '/ic', allow_discovery: false}, s => console.log('PeerServer on', s.address()));
