const admin = db.getSiblingDB('admin');

try {
  const authentication = admin.auth(
    process.env.MONGO_INITDB_ROOT_USERNAME,
    process.env.MONGO_INITDB_ROOT_PASSWORD,
  );
  if (authentication.ok !== 1) {
    quit(1);
  }

  try {
    rs.status();
  } catch (error) {
    if (error.code !== 94) throw error;
    rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] });
  }

  if (!db.hello().isWritablePrimary) quit(1);
} catch {
  quit(1);
}
