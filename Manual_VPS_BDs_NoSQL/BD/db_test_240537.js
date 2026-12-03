// Ejercicio histórico. Su ejecución no recrea objetos en el catálogo operativo.
const d = db.getSiblingDB('db_test_fixture_historica');
const specs = {
 product_reviews: {review_ID:'int',product_ID:'int',user_ID:'int',rating:'int',comment:'string',status:'string',created_at:'date'},
 sending_tracking: {tracking_ID:'int',order_ID:'int',carrier:'string',tracking_number:'string',status:'string',location:'string',created_at:'date'},
 user_addresses: {address_ID:'int',user_ID:'int',street:'string',number:'string',neighborhood:'string',city:'string',state:'string',postal_code:'string',country:'string',status:'string'}
};
for (const [name, fields] of Object.entries(specs)) {
 const properties = Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,{bsonType:v}]));
 if(name==='product_reviews') Object.assign(properties.rating,{minimum:1,maximum:5});
 properties.status.enum=name==='sending_tracking'?['pending','shipped','in_transit','delivered','cancelled']:['active','inactive'];
 if(!d.getCollectionNames().includes(name)) d.createCollection(name,{validator:{$jsonSchema:{bsonType:'object',required:Object.keys(fields),properties}}});
 d[name].createIndex({[Object.keys(fields)[0]]:1},{unique:true});
}
d.product_reviews.createIndex({product_ID:1}); d.product_reviews.createIndex({user_ID:1}); d.sending_tracking.createIndex({order_ID:1}); d.user_addresses.createIndex({user_ID:1});
const views=[
 ['active_addresses','user_addresses',[{$match:{status:'active'}}]],
 ['active_reviews','product_reviews',[{$match:{status:'active'}}]],
 ['review_summary','product_reviews',[{$match:{status:'active'}},{$group:{_id:'$product_ID',total_reviews:{$sum:1},average_rating:{$avg:'$rating'}}}]],
 ['shipment_summary','sending_tracking',[{$group:{_id:'$status',total_shipments:{$sum:1}}}]],
 ['tracking_by_order','sending_tracking',[{$sort:{created_at:-1}},{$group:{_id:'$order_ID',tracking:{$push:'$$ROOT'}}}]]
];
for(const [suffix,source,pipeline] of views){const name='bdn240537_'+suffix;if(!d.getCollectionNames().includes(name)) d.createView(name,source,pipeline);}
// Datos ficticios de demostracion; no reemplazan registros existentes.
const i=NumberInt(1);
d.product_reviews.updateOne({review_ID:i},{$setOnInsert:{product_ID:i,user_ID:i,rating:NumberInt(5),comment:'Excelente producto',status:'active',created_at:new Date()}},{upsert:true});
d.sending_tracking.updateOne({tracking_ID:i},{$setOnInsert:{order_ID:i,carrier:'DHL',tracking_number:'ENV240537001',status:'in_transit',location:'Puebla',created_at:new Date()}},{upsert:true});
d.user_addresses.updateOne({address_ID:i},{$setOnInsert:{user_ID:i,street:'Calle de prueba',number:'10',neighborhood:'Centro',city:'Xicotepec',state:'Puebla',postal_code:'73080',country:'Mexico',status:'active'}},{upsert:true});
printjson(d.getCollectionInfos().map(x=>({name:x.name,type:x.type})));
