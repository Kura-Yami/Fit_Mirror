# Fit Mirror mobile

The React Native app includes the workout feed, saved workouts, a weekly plan, creator video posts, downloads, and a test FIT wallet. Native MediaPipe tracks push-up reps on the device. Plan, practice history, and downloads are stored on this device.

## Try it on a phone

### Test Strength, Endurance and Mobility

The mobile palette is near-black with vibrant violet actions and electric-purple progress accents. Home prioritizes the next planned workout, then training progress. Profile shows three training stats and a symbolic mirror figure with four stages (levels 1, 6, 11 and 16). The figure represents progression, not a prediction of body composition.

Home includes a weekly activity strip, three compact stat cards and a prominent next-workout action. Profile uses the four-stage mirror artwork in `assets/mirror-stages.png`; it is a 2×2 atlas, displayed one quadrant at a time. Timed practice has a large violet-ring countdown and completion screens highlight the stat earned. The selected anime icon is in `assets/icon.png`, with screenshot controls removed, and is configured for the launcher and the in-app brand header. Artwork generation prompts are stored beside the assets.

`with-launcher-inset.cjs` keeps the full icon wordmark inside Android's adaptive launcher viewport. It runs after resource generation during prebuild, so regenerating `android/` preserves the padding.

- **Strength:** use the existing camera-tracked push-up practice, or its simulated completion when signed out.
- **Endurance:** Home → Marching in place · test. Start a 60-second timer or choose **Simulate completion now**.
- **Mobility:** Home → Shoulder circles · test. Start a 30-second timer or simulate completion.

Both timed tests include written instructions, without reference videos or camera verification. Their results appear in **Profile → Test progression**, separately from real training progress, and never earn FIT. The timer pauses when the app leaves the foreground. Test workouts can also be saved and scheduled locally.

Use the level chips in **Test progression** to preview all four mirror appearances without changing points. Push-up simulation is available while signed in as well as signed out.

Prototype scoring awards two points to the relevant stat per supported workout per local day; ten points advance a level. Repeating a workout on the same day does not add more points. Only built-in camera push-ups currently contribute to real training stats. Manual logs do not earn stat points. These are training scores, not validated measurements of strength, endurance or mobility. Camera workout history is reused with one credit per workout per day; historical same-day repeats no longer advance levels separately.

### Existing camera flow

To test the flow without the camera, open **Home → Open workout** when push-ups are featured, or find **Push-up practice** under **Exercise**. Tap **Add to plan** and pick a date or a weekly repeat. Use **⋯ → Preview a completed workout** to simulate the workout, then check **Plan** and **Profile → FIT wallet**. Preview posts and test FIT stay on the phone.

In **Plan**, calendar dots mark scheduled dates. Tap a date to see its workouts, or open **All workouts** to see dated workouts and weekly repeats for the displayed month.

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

For a connected ARM64 Android phone, add `'-PreactNativeArchitectures=arm64-v8a'` to the Gradle command to build just that architecture. Install with `adb install -r <apk-path>` to update the existing application while keeping its local data. The phone must authorize USB debugging for this computer. Use the Java runtime included with Android Studio if the system Java version is incompatible.

The current ARM64 test APK is also saved at `artifacts/fit-mirror-ui-arm64.apk`. It includes the JavaScript bundle and can launch without a development server. Before building, run `npx eslint 'mobile/*.{js,jsx,mjs,cjs}' --quiet` and `node --test mobile/flow.test.mjs mobile/pushUpFraming.test.mjs` from the repository root. The mobile lint rule catches undefined references that bundling alone does not reject.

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
