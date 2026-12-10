const fs = require('node:fs');
const path = require('node:path');

const moduleRoot = path.join(__dirname, 'node_modules', 'react-native-pose-detection');

function update(relativePath, originals, replacement) {
  const file = path.join(moduleRoot, relativePath);
  const source = fs.readFileSync(file, 'utf8');
  if (source.includes(replacement)) return;
  const original = [originals].flat().find(candidate => source.includes(candidate));
  if (!original) throw new Error(`Review the wide camera integration for ${relativePath}`);
  fs.writeFileSync(file, source.replace(original, replacement));
}

update(
  'android/src/main/java/com/posedetection/camera/CameraSource.kt',
  [`        val camera = provider.bindToLifecycle(owner, selector, config)
        if (lens == Facing.BACK) {
            val minimumZoom = camera.cameraInfo.zoomState.value?.minZoomRatio
            if (minimumZoom != null && minimumZoom < 1f) {
                camera.cameraControl.setZoomRatio(minimumZoom)
            }
        }`, '        provider.bindToLifecycle(owner, selector, config)'],
  `        val camera = provider.bindToLifecycle(owner, selector, config)
        val minimumZoom = camera.cameraInfo.zoomState.value?.minZoomRatio
        if (minimumZoom != null && minimumZoom < 1f) {
            camera.cameraControl.setZoomRatio(minimumZoom)
        }`,
);

update(
  'ios/camera/CameraSource+Session.swift',
  '    return AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: target.position)',
  `    if target.position == .back,
       let wide = AVCaptureDevice.default(.builtInUltraWideCamera, for: .video, position: .back) {
      return wide
    }
    return AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: target.position)`,
);
