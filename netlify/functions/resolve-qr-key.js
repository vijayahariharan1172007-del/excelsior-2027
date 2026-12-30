const {invokeVercel}=require('../adapter');
const handler=require('../../api/resolve-qr-key');
exports.handler=(event)=>invokeVercel(handler,event);
