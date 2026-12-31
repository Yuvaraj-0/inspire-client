const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

module.exports = async function manualCourier({ web, call, newContext, viewport, mongoose }) {
  const email = 'courier@example.test', password = randomUUID();
  const { token } = await call('/auth/register',null,{email,password});
  await call('/api/store',token,{ name: 'Parcel Store', slug: 'parcel-shop', whatsapp: '9876543210' });
  await call('/api/seller/products',token,{ name:'Canvas bag',category:'Bags',basePrice:145 });
  const photo = web + '/fixture-image.png';
  await mongoose.connection.collection('products').updateOne({name:'Canvas bag'},{$set:{images:[photo]}});
  const [p] = await call('/api/seller/products',token);
  const buyer = await newContext({viewport});
  const page = await buyer.newPage();
  const admin = await (await newContext({viewport})).newPage();
  const button = (tab,name) => tab.getByRole('button',{name,exact:true});
  async function check(tab, step) {
    assert.ok(await tab.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth+1), step+' overflow');
    if (process.env.STYLE_CAPTURE) await tab.screenshot({path:process.env.STYLE_CAPTURE+'/'+step+viewport.width+'.png',fullPage:true});
  }
  for (const tab of [page,admin]) {
    tab.setDefaultTimeout(9000);
    await tab.route(photo,r=>r.fulfill({contentType:'image/png',body:Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFhQH/Q2d5TgAAAABJRU5ErkJggg==','base64')}));
  }
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'canShare',{value: data=>!!data.files.length});
    Object.defineProperty(navigator,'share',{value:async data=>{window.shared=data.files.map(f=>f.name);}});
  });
  await page.goto(web+'/s/parcel-shop');
  await page.getByRole('link',{name:/Canvas bag/}).click();
  await button(page,'Add to cart').click();
  await button(page,'Order on WhatsApp').click();
  for (const [name,value] of Object.entries({name:'Guest Buyer',phone:'9876543210',address:'10 Blue Street',
      city:'Chennai',state:'Tamil Nadu',pincode:'600001'}))
    await page.locator('#co-'+name).fill(value);
  await button(page,'Place WhatsApp order').click();
  await page.getByText('Enter a valid alternative number.').waitFor();
  assert.equal((await call('/api/seller/orders',token)).length,0);
  await page.locator('#co-phone2').fill('9123456789');
  await check(page,'whatsapp-checkout');
  await button(page,'Place WhatsApp order').click();
  await page.getByText('Order confirmed',{exact:true}).waitFor();
  const orders = await call('/api/seller/orders',token);
  assert.equal(orders.length,1);
  const [order] = orders;
  assert.equal(order.viaWhatsApp,true);
  const dest = new URL(await page.getByRole('link',{name:'Open WhatsApp'}).getAttribute('href'));
  assert.equal(dest.origin+dest.pathname,'https://wa.me/919876543210');
  const msg = dest.searchParams.get('text');
  const sellerLink = web+'/dashboard/orders?order='+order.id;
  for (const part of ['Guest Buyer','9876543210','9123456789','10 Blue Street','Chennai','Tamil Nadu','600001',
    'Canvas bag',web+'/s/parcel-shop/products/'+p.id,photo,'₹145.00',sellerLink]) assert.ok(msg.includes(part),part);
  assert.doesNotMatch(msg,/Email:|guestTrackingKey|deliveryPin/);
  await page.getByText('Review order message').click();
  await button(page,'Prepare photo attachments').click();
  await button(page,'Share photo files').click();
  assert.deepEqual(await page.evaluate(()=>window.shared),['product-1.png']);
  await check(page,'whatsapp-confirmed');
  await page.getByRole('link',{name:'Track order'}).click();
  await page.getByText('Your order has been received').first().waitFor();
  assert.ok(!msg.includes(new URL(page.url()).hash.slice(1)));
  await admin.goto(sellerLink);
  await admin.locator('input[type=email]').fill(email);
  await admin.locator('input[type=password]').fill(password);
  await button(admin,'Sign In').click();
  await admin.getByLabel('Courier company').waitFor();
  assert.equal(admin.url(),sellerLink);
  await button(admin,'Mark shipped').click();
  await admin.getByText(/Enter the courier name/).waitFor();
  await admin.getByLabel('Courier company').fill('DTDC');
  await admin.getByLabel('Tracking number').fill('ABC1234567');
  await check(admin,'parcel');
  await button(admin,'Mark shipped').click();
  await button(admin,'Mark delivered').waitFor();
  await page.reload();
  await page.getByText('ABC1234567',{exact:true}).waitFor();
  assert.equal(await page.getByRole('link',{name:'Track with courier'}).getAttribute('href'),'https://www.dtdc.com/in/');
  await check(page,'parcel-tracking');
  await button(admin,'Mark delivered').click();
  await admin.getByText('Order status updated',{exact:true}).first().waitFor();
  await button(page,'Refresh tracking').click();
  await page.getByText('Your order was delivered').first().waitFor();
  assert.equal((await call('/api/seller/orders',token))[0].status,'delivered');
  console.log('PASS Free WhatsApp receipt, photo sharing stub, seller login deep link, manual shipment and private guest tracking',viewport.width);
  return {page,admin,token};
};
