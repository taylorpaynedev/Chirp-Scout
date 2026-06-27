import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useBirdModel, runInference, runInferenceMulti } from "../services/tflite";
import { useTheme } from "../theme";

const MAX_SHOTS = 8;

const SCREEN_BACKGROUND = require("../../assets/images/result-background.png");

export function CameraScreen({ navigation }: any) {
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [capturing, setCapturing] = useState(false);
  const [identifying, setIdentifying] = useState(false);
  const [shots, setShots] = useState<string[]>([]);
  const birdModel = useBirdModel();
  const model = birdModel.state === "loaded" ? birdModel.model : undefined;
  const state = birdModel.state;
  const theme = useTheme();

  if (!permission) {
    return (
      <ImageBackground source={SCREEN_BACKGROUND} style={styles.center} resizeMode="cover" />
    );
  }

  if (!permission.granted) {
    return (
      <ImageBackground source={SCREEN_BACKGROUND} style={styles.center} resizeMode="cover">
        <Text style={styles.permissionText}>
          Camera access is required to identify birds.
        </Text>
        <TouchableOpacity
          style={[styles.button, { backgroundColor: theme.accent }]}
          onPress={requestPermission}
        >
          <Text style={[styles.buttonText, { color: theme.accentText }]}>
            Grant Permission
          </Text>
        </TouchableOpacity>
      </ImageBackground>
    );
  }

  const busy = capturing || identifying;
  const atMaxShots = shots.length >= MAX_SHOTS;

  async function handleCapture() {
    if (!cameraRef.current || busy || atMaxShots) return;
    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      if (!photo) return;
      setShots((prev) => [...prev, photo.uri]);
    } catch (err) {
      console.error("Capture error", err);
    } finally {
      setCapturing(false);
    }
  }

  // Run inference over every captured shot and ensemble the results. One shot
  // behaves like a single-photo identify; more shots improve accuracy.
  async function handleIdentify() {
    if (busy || shots.length === 0) return;
    setIdentifying(true);
    try {
      const predictions = await runInferenceMulti(model, shots);
      navigation.navigate("Result", {
        photoUri: shots[0],
        photoUris: shots,
        predictions,
      });
      setShots([]);
    } catch (err) {
      console.error("Inference error", err);
    } finally {
      setIdentifying(false);
    }
  }

  function handleRemoveShot(uri: string) {
    if (busy) return;
    setShots((prev) => prev.filter((u) => u !== uri));
  }

  async function handlePickFromLibrary() {
    if (busy) return;
    setIdentifying(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
      });
      if (result.canceled) return;

      const photoUri = result.assets[0].uri;
      const predictions = await runInference(model, photoUri);
      navigation.navigate("Result", { photoUri, predictions });
    } catch (err) {
      console.error("Inference error", err);
    } finally {
      setIdentifying(false);
    }
  }

  const modelReady = state === "loaded";

  return (
    <ImageBackground source={SCREEN_BACKGROUND} style={styles.background} resizeMode="cover">
      <SafeAreaView style={styles.container}>
        <View style={styles.cameraCard}>
          <CameraView ref={cameraRef} style={styles.camera} facing="back" />
        </View>

        <View style={styles.footer}>
        {state === "loading" && (
          <Text style={styles.loadingText}>Loading model…</Text>
        )}
        {state === "error" && (
          <Text style={styles.loadingText}>Model not available — train and add bird_model.tflite</Text>
        )}

        {shots.length > 0 ? (
          <>
            <Text style={styles.hintText}>
              {atMaxShots
                ? `${MAX_SHOTS} shots (max) — averaged for accuracy`
                : shots.length === 1
                ? "Add more shots for better accuracy"
                : `${shots.length} shots — averaged for accuracy`}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.thumbScroll}
              contentContainerStyle={styles.thumbStrip}
            >
              {shots.map((uri) => (
                <TouchableOpacity
                  key={uri}
                  style={styles.thumbWrap}
                  onPress={() => handleRemoveShot(uri)}
                  disabled={busy}
                >
                  <Image source={{ uri }} style={styles.thumb} />
                  <View style={styles.thumbRemove}>
                    <Text style={styles.thumbRemoveText}>×</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        ) : (
          <Text style={styles.hintText}>
            Tap to capture — take one or several shots
          </Text>
        )}

        <View style={styles.controls}>
          <TouchableOpacity
            style={[styles.libraryButton, (!modelReady || busy) && styles.captureButtonDisabled]}
            onPress={handlePickFromLibrary}
            disabled={!modelReady || busy}
          >
            <Text style={styles.libraryButtonText}>Library</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.captureButton,
              (!modelReady || busy || atMaxShots) && styles.captureButtonDisabled,
            ]}
            onPress={handleCapture}
            disabled={!modelReady || busy || atMaxShots}
          >
            {capturing ? (
              <ActivityIndicator color={DARK_GREEN} size="small" />
            ) : (
              <View style={styles.captureInner} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.identifyButton,
              (!modelReady || busy || shots.length === 0) && styles.captureButtonDisabled,
            ]}
            onPress={handleIdentify}
            disabled={!modelReady || busy || shots.length === 0}
          >
            {identifying ? (
              <ActivityIndicator color={DARK_GREEN} size="small" />
            ) : (
              <Text style={styles.identifyText}>
                {shots.length > 0 ? `Identify (${shots.length})` : "Identify"}
              </Text>
            )}
          </TouchableOpacity>
        </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const DARK_GREEN = "#2f5d2c";

const styles = StyleSheet.create({
  background: { flex: 1 },
  container: { flex: 1, backgroundColor: "transparent" },
  cameraCard: {
    flex: 1,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 3,
    borderColor: "rgba(47,93,44,0.35)",
    backgroundColor: "#000",
  },
  camera: { flex: 1 },
  footer: {
    paddingTop: 16,
    paddingBottom: 24,
    alignItems: "center",
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    width: "100%",
    paddingHorizontal: 24,
  },
  libraryButton: {
    width: 72,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  libraryButtonText: {
    color: DARK_GREEN,
    fontSize: 14,
    fontWeight: "600",
  },
  identifyButton: {
    width: 72,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  identifyText: {
    color: DARK_GREEN,
    fontSize: 14,
    fontWeight: "700",
  },
  loadingText: {
    color: DARK_GREEN,
    marginBottom: 12,
    fontSize: 14,
    opacity: 0.9,
  },
  hintText: {
    color: DARK_GREEN,
    marginBottom: 12,
    fontSize: 13,
    opacity: 0.8,
  },
  thumbScroll: {
    width: "100%",
    maxHeight: 68,
  },
  thumbStrip: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 8,
    alignItems: "center",
  },
  thumbWrap: {
    width: 56,
    height: 56,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(47,93,44,0.4)",
  },
  thumbRemove: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(0,0,0,0.75)",
    alignItems: "center",
    justifyContent: "center",
  },
  thumbRemoveText: {
    color: "#fff",
    fontSize: 14,
    lineHeight: 16,
    fontWeight: "700",
  },
  captureButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "rgba(255,255,255,0.6)",
    borderWidth: 4,
    borderColor: DARK_GREEN,
    alignItems: "center",
    justifyContent: "center",
  },
  captureButtonDisabled: { opacity: 0.4 },
  captureInner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: DARK_GREEN,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  permissionText: { fontSize: 16, textAlign: "center", marginBottom: 20, color: DARK_GREEN },
  button: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  buttonText: { fontSize: 16, fontWeight: "600" },
});
