const {invokeVercel}=require('../adapter');const handler=require('../../api/verify-email-otp');exports.handler=(event,context)=>invokeVercel(handler,event);
