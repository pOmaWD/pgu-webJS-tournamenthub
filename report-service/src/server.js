const { createApp } = require('./app');

const port = Number(process.env.PORT || 4100);
const app = createApp({ internalKey: process.env.REPORT_SERVICE_KEY });

const server = app.listen(port, () => {
  console.log(`report-service слушает порт ${port}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
