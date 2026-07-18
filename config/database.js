const { Sequelize } = require('sequelize');

// Parse the DATABASE_URL and handle Neon-specific SSL
const dbUrl = process.env.DATABASE_URL || '';

const sequelize = new Sequelize(dbUrl, {
  dialect: 'postgres',
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: false,
    },
  },
  logging: false,
  pool: {
    max: 5,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
});

const connectDB = async (retries = 3) => {
  for (let i = 0; i < retries; i++) {
    try {
      await sequelize.authenticate();
      console.log('✓ PostgreSQL Connected (Neon)');

      // Sync all models
      await sequelize.sync({ alter: true });
      console.log('✓ Database tables synced');

      return sequelize;
    } catch (error) {
      console.error(`✗ Database connection attempt ${i + 1}/${retries} failed:`, error.message);
      if (i < retries - 1) {
        console.log(`  Retrying in 3 seconds...`);
        await new Promise(resolve => setTimeout(resolve, 3000));
      } else {
        console.error('✗ All database connection attempts failed.');
        if (process.env.NODE_ENV === 'production') {
          console.error('✗ FATAL: Database connection required in production');
          process.exit(1);
        }
      }
    }
  }
};

module.exports = { sequelize, connectDB };
