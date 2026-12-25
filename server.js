const { createApp } = require('./server/app');

const port = Number(process.env.PORT) || 3000;
const server = createApp({ apiBaseUrl: process.env.API_BASE_URL }).listen(port, '0.0.0.0', () => {
    console.log(`SevaLog website on http://localhost:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
