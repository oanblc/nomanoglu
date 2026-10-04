// iOS MRZ OCR için yerel VisionOcr pod'unu (Apple Vision) her prebuild'de geri koyar.
// `ios/` gitignore'lu olduğundan (prebuild çıktısı) kaynak native/VisionOcr altında tutulur.
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const POD_LINE = "  pod 'VisionOcr', :path => './VisionOcr'";

module.exports = function withVisionOcr(config) {
  return withDangerousMod(config, [
    'ios',
    async (cfg) => {
      const projectRoot = cfg.modRequest.projectRoot;
      const iosRoot = cfg.modRequest.platformProjectRoot;

      // 1) Kaynak dosyaları ios/VisionOcr altına kopyala
      const src = path.join(projectRoot, 'native', 'VisionOcr');
      const dest = path.join(iosRoot, 'VisionOcr');
      fs.mkdirSync(dest, { recursive: true });
      for (const file of fs.readdirSync(src)) {
        fs.copyFileSync(path.join(src, file), path.join(dest, file));
      }

      // 2) Podfile'a pod satırını ekle (yoksa)
      const podfilePath = path.join(iosRoot, 'Podfile');
      const podfile = fs.readFileSync(podfilePath, 'utf8');
      if (!podfile.includes("pod 'VisionOcr'")) {
        if (!podfile.includes('use_expo_modules!')) {
          throw new Error('withVisionOcr: Podfile içinde use_expo_modules! bulunamadı');
        }
        fs.writeFileSync(
          podfilePath,
          podfile.replace('use_expo_modules!', `use_expo_modules!\n${POD_LINE}`)
        );
      }
      return cfg;
    },
  ]);
};
