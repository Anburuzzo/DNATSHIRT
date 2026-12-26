import { useContext, useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Text as SvgText, TSpan } from "react-native-svg";
import { useVideoPlayer, VideoView } from "expo-video";
import GradientBackground from "../src/components/GradientBackground";
import { router, useRootNavigationState } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthContext } from "../src/context/AuthContext";

// Dress-drop splash video (4s). The MP4 is uploaded separately to
// assets/videos/dna-dress-drop-splash.mp4 (binary, via GitHub web upload).
const SPLASH_VIDEO = require("../assets/videos/dna-dress-drop-splash.mp4");
// Safety cap only, so the app can never hang on the splash if the video
// stalls. The normal exit is the player's playToEnd event: the video is
// 4s, but loading/decoding on a cold start can take a while before the
// first frame, so a short cap from mount cut the video midway.
const SPLASH_TIMEOUT_MS = 8000;
// If the video errors, fall back to the logo splash for about as long as
// the old splash showed before redirecting.
const FALLBACK_MIN_MS = 1750;

export default function Index() {
  const { user, loading: authLoading } = useContext(AuthContext);
  const rootNavigationState = useRootNavigationState();
  const opacity = useRef(new Animated.Value(0)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(0.86)).current;
  const nameOpacity = useRef(new Animated.Value(0)).current;
  const [videoDone, setVideoDone] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const startedAt = useRef(Date.now()).current;
  const navigated = useRef(false);

  const player = useVideoPlayer(SPLASH_VIDEO, (videoPlayer) => {
    videoPlayer.loop = false;
    videoPlayer.muted = true;
    videoPlayer.play();
  });

  useEffect(() => {
    const animation = Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, speed: 13, bounciness: 5, useNativeDriver: true }),
      Animated.timing(nameOpacity, { toValue: 1, duration: 500, delay: 420, useNativeDriver: true }),
    ]);
    animation.start();

    return () => animation.stop();
  }, [opacity, scale, nameOpacity]);

  useEffect(() => {
    const endSubscription = player.addListener("playToEnd", () => setVideoDone(true));
    const statusSubscription = player.addListener("statusChange", ({ status }) => {
      if (status === "error") setVideoFailed(true);
      // Make sure playback actually starts once the video is ready, so
      // the full video plays instead of sitting on the first frame until
      // the safety timeout.
      if (status === "readyToPlay" && !player.playing) player.play();
    });
    const timeout = setTimeout(() => setVideoDone(true), SPLASH_TIMEOUT_MS);

    return () => {
      endSubscription.remove();
      statusSubscription.remove();
      clearTimeout(timeout);
    };
  }, [player]);

  useEffect(() => {
    // Wait for auth resolution, a mounted root navigator, and the splash
    // video (or tap-to-skip / timeout / error fallback) before replacing
    // the initial route; otherwise the nested (tabs) navigator may not
    // exist yet.
    if (authLoading || !rootNavigationState?.key || navigated.current) return;
    if (!videoDone && !videoFailed) return;

    const elapsed = Date.now() - startedAt;
    const wait = videoFailed && !videoDone ? Math.max(0, FALLBACK_MIN_MS - elapsed) : 0;
    const redirectTimer = setTimeout(() => {
      if (navigated.current) return;
      navigated.current = true;
      Animated.timing(screenOpacity, { toValue: 0, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(({ finished }) => {
        if (finished) router.replace(user ? "/home" : "/login");
      });
    }, wait);

    return () => clearTimeout(redirectTimer);
  }, [authLoading, rootNavigationState?.key, screenOpacity, startedAt, user, videoDone, videoFailed]);

  return (
    <GradientBackground>
      <Animated.View style={[styles.screen, { opacity: screenOpacity }]}>
      <Pressable
        accessibilityLabel="DNA TSHIRT"
        accessibilityHint="Tap to skip"
        onPress={() => setVideoDone(true)}
        style={styles.screen}
      >
        <StatusBar style="dark" />
        {/* Logo splash stays underneath as the fallback if the video
            cannot play. */}
        <Animated.View style={[styles.brand, { opacity, transform: [{ scale }] }]}>
          <Svg width={196} height={78} viewBox="0 0 118 46">
            <Defs>
              <SvgLinearGradient id="dnaASplash" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#FF8A00" />
                <Stop offset="1" stopColor="#FF2E7E" />
              </SvgLinearGradient>
            </Defs>
            <SvgText x="0" y="38" fontSize="44" fontWeight="900" fill="#0B1226">
              DN<TSpan fill="url(#dnaASplash)">A</TSpan>
            </SvgText>
          </Svg>
          <Animated.View style={[styles.nameWrap, { opacity: nameOpacity }]}>
            <Text style={styles.name}>T S H I R T</Text>
          </Animated.View>
        </Animated.View>
        {!videoFailed ? (
          <VideoView
            player={player}
            style={[StyleSheet.absoluteFill, styles.video]}
            // contain, not cover: the 9:16 video on taller phones was
            // cropped left/right, cutting the dress sleeves. The matching
            // peach-pink-purple GradientBackground behind blends with the
            // video's own gradient, so the full dress stays visible.
            contentFit="contain"
            nativeControls={false}
          />
        ) : null}
      </Pressable>
      </Animated.View>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "transparent", alignItems: "center", justifyContent: "center" },
  brand: { alignItems: "center", justifyContent: "center" },
  nameWrap: { alignItems: "center", marginTop: 10 },
  name: { color: "#0B1226", fontSize: 20, fontWeight: "800", letterSpacing: 4 },
  video: { backgroundColor: "transparent" },
});
