const fs = require('node:fs/promises');
const path = require('node:path');
const { withFinalizedMod } = require('@expo/config-plugins');

// Android clips a 108dp adaptive layer to a 72dp launcher viewport. Keep the
// selected artwork inside that viewport so its FIT MIRROR wordmark survives.
module.exports = function withLauncherInset(config) {
  return withFinalizedMod(config, ['android', async result => {
    const directory = path.join(result.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'mipmap-anydpi-v26');
    const foreground = '<foreground android:drawable="@mipmap/ic_launcher_foreground"/>';
    const inset = '<foreground><inset android:drawable="@mipmap/ic_launcher_foreground" android:insetLeft="16.6667%" android:insetTop="16.6667%" android:insetRight="16.6667%" android:insetBottom="16.6667%"/></foreground>';
    for (const name of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
      const file = path.join(directory, name);
      const xml = await fs.readFile(file, 'utf8');
      if (xml.includes(inset)) continue;
      if (!xml.includes(foreground)) throw new Error(`Review adaptive launcher format before adding artwork padding: ${name}`);
      await fs.writeFile(file, xml.replace(foreground, inset));
    }
    return result;
  }]);
};
