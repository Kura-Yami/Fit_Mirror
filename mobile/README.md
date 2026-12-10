# Fit Mirror mobile

The React Native app includes the workout feed, saved workouts, a weekly plan, creator video posts, downloads, and a test FIT wallet. Native MediaPipe tracks push-up reps on the device. Plan, practice history, and downloads are stored on this device.

## Try it on a phone

To test the flow without the camera, open **Home → Open push-up practice**, save it, and add it under **Plan → Schedule from saved**. Use **Preview a completed workout** to simulate the workout, then check **Plan** and **Profile → FIT wallet**. Preview posts and test FIT stay on the phone.

For live tracking, open **Start camera practice**, turn your phone sideways, and tap **Start camera**. Place the phone low and side-on with your shoulders, wrists, hips, knees, and ankles visible. Use **Flip camera** to switch between rear and front views. Hold the top push-up position for three continuous seconds to begin counting reps. Complete three sets of ten accepted reps. Rest for about a minute between sets or tap **Start next set** when ready. Toggle **Voice** to mute corrections and the start cue.

If you sign in, creator uploads and workout saves use the same Supabase project as the website. Signed-in uploads require the exercise-label migration in `supabase/migrations/`. For cloud builds, set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` to the project URL and a publishable key.

## Build the Android APK on Windows

With Java and the Android SDK configured, run these commands from `mobile`:

```powershell
npm ci
npx expo prebuild --platform android --no-install
Set-Location android
.\gradlew.bat :app:assembleRelease --max-workers 4 '-Dorg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1536m -Dfile.encoding=UTF-8'
```

The APK is written to `android/app/build/outputs/apk/release/app-release.apk` relative to `mobile`. The generated Android project uses a test signing key. The APK can be sideloaded and does not need a Metro server.

## Build for an iPhone

### Personal testing on a Mac

You can install the native app on your own iPhone using a free Apple Account and Xcode. From `mobile`, run `npm ci` and `npx expo prebuild --platform ios` on the Mac. Open the generated workspace in `ios/` using Xcode. Sign in under **Settings → Apple Accounts**, choose your **Personal Team** under **Signing & Capabilities**, and run the app on the connected iPhone. If Xcode reports that the bundle ID is already taken, use a unique personal bundle ID. The free provisioning profile expires after seven days.

### Share an install link

An internal build requires an Expo account, a paid Apple Developer team, and a registered test iPhone. Run these commands from `mobile` and authorize signing in the terminal or browser:

```text
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest device:create
npx eas-cli@latest build --platform ios --profile preview
```

EAS returns the install link for the registered devices. The `testflight` profile is available if the team uses App Store Connect. Expo Go cannot load the bundled native MediaPipe module.
