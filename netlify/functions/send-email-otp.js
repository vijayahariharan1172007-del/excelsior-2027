const {invokeVercel}=require('../adapter');const handler=require('../../api/send-email-otp');exports.handler=(event,context)=>invokeVercel(handler,event);
