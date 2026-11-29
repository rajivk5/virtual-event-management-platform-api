require('dotenv').config();

const { app } = require('./app');
const { connectDatabase } = require('./config/database');

const port = Number(process.env.PORT) || 3000;

async function startServer() {
  try {
    await connectDatabase();
    return app.listen(port, () => {
      console.log(`Virtual Event API listening on port ${port}`);
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return null;
  }
}

if (require.main === module) startServer();

module.exports = { startServer };
