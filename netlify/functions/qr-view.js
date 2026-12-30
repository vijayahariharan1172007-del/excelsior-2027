const {invokeVercel}=require('../adapter');const handler=require('../../api/qr-view');exports.handler=(event)=>invokeVercel(handler,event);
