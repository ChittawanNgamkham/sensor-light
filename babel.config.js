// Babel config ที่ Expo ต้องการ — babel-preset-expo รองรับ expo-router (file-based routing) ให้เอง
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
  };
};
