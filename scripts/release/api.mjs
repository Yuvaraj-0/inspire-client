// Child process. The parent supplies only disposable connection details and synthetic keys.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(resolve('package.json'));
const mongoose = require('mongoose');
await import('./cloudinary.mjs');
await import('./razorpay.mjs');
const { app } = await import(pathToFileURL(resolve('server.js')));
await mongoose.connect(process.env.MONGODB_URI);
await Promise.all(Object.values(mongoose.models).map(model => model.init()));
const listener = app.listen(31287, '127.0.0.1', () => process.send('listening'));
process.on('disconnect', () => listener.close(() => process.exit()));
