import { useCallback, useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  arrayUnion,
  arrayRemove,
  Timestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../authContext";
import { useTheme } from "../theme";

export default function SocialScreen() {
  const { colors, settings } = useTheme();
  const { user, profile, setProfile } = useAuth();
  const unit = settings.weightUnit || "lbs";

  const [tab, setTab] = useState("friends"); // "friends", "challenges"
  const [refreshing, setRefreshing] = useState(false);

  // Friends
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [friends, setFriends] = useState([]);

  // Challenges
  const [challenges, setChallenges] = useState([]);
  const [showNewChallenge, setShowNewChallenge] = useState(false);
  const [challengeTarget, setChallengeTarget] = useState("");
  const [challengeType, setChallengeType] = useState("workouts"); // "workouts" or "volume"
  const [challengeDays, setChallengeDays] = useState("7");

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  async function loadData() {
    await Promise.all([loadFriends(), loadChallenges()]);
  }

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  // --- Friends ---
  async function searchUsers() {
    if (!searchQuery.trim()) return;
    try {
      const searchTerm = searchQuery.trim();
      const q = query(collection(db, "users"));
      const snap = await getDocs(q);
      const results = snap.docs
        .filter((d) => {
          const data = d.data();
          return (
            d.id !== user.uid &&
            (data.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
              data.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
              data.friendCode?.toUpperCase() === searchTerm.toUpperCase())
          );
        })
        .map((d) => ({ uid: d.id, ...d.data() }));
      setSearchResults(results);
    } catch (err) {
      console.log("Search error:", err);
    }
  }

  function copyFriendCode() {
    if (Platform.OS === "web") {
      navigator.clipboard.writeText(profile?.friendCode || "").then(() => {
        doAlert("Friend code copied!");
      });
    } else {
      const { Share } = require("react-native");
      Share.share({ message: `Add me on Gym Tracker! My friend code is: ${profile?.friendCode}` });
    }
  }

  async function followUser(targetUid) {
    try {
      // Add to my following
      await updateDoc(doc(db, "users", user.uid), {
        following: arrayUnion(targetUid),
      });
      // Add to their followers
      await updateDoc(doc(db, "users", targetUid), {
        followers: arrayUnion(user.uid),
      });
      // Update local profile
      const updatedProfile = {
        ...profile,
        following: [...(profile.following || []), targetUid],
      };
      setProfile(updatedProfile);
      await loadFriends();
    } catch (err) {
      console.log("Follow error:", err);
    }
  }

  async function unfollowUser(targetUid) {
    try {
      await updateDoc(doc(db, "users", user.uid), {
        following: arrayRemove(targetUid),
      });
      await updateDoc(doc(db, "users", targetUid), {
        followers: arrayRemove(user.uid),
      });
      const updatedProfile = {
        ...profile,
        following: (profile.following || []).filter((id) => id !== targetUid),
      };
      setProfile(updatedProfile);
      await loadFriends();
    } catch (err) {
      console.log("Unfollow error:", err);
    }
  }

  async function loadFriends() {
    try {
      const myDoc = await getDoc(doc(db, "users", user.uid));
      const myData = myDoc.data();
      const followingIds = myData?.following || [];

      const friendsList = [];
      for (const uid of followingIds) {
        const friendDoc = await getDoc(doc(db, "users", uid));
        if (friendDoc.exists()) {
          friendsList.push({ uid, ...friendDoc.data() });
        }
      }
      setFriends(friendsList);
    } catch (err) {
      console.log("Load friends error:", err);
    }
  }

  // --- Challenges ---
  async function loadChallenges() {
    try {
      const q = query(
        collection(db, "challenges"),
        orderBy("createdAt", "desc")
      );
      const snap = await getDocs(q);
      const loaded = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter(
          (c) => c.challengerId === user.uid || c.challengedId === user.uid
        );
      setChallenges(loaded);
    } catch (err) {
      console.log("Load challenges error:", err);
    }
  }

  async function createChallenge(friendUid, friendName) {
    try {
      await addDoc(collection(db, "challenges"), {
        challengerId: user.uid,
        challengerName: profile?.displayName || "Anonymous",
        challengerScore: 0,
        challengedId: friendUid,
        challengedName: friendName,
        challengedScore: 0,
        type: challengeType,
        days: parseInt(challengeDays) || 7,
        status: "pending", // pending, active, completed
        createdAt: Timestamp.now(),
        endsAt: new Date(Date.now() + (parseInt(challengeDays) || 7) * 86400000).toISOString(),
      });
      setShowNewChallenge(false);
      setChallengeTarget("");
      await loadChallenges();
      doAlert("Challenge sent!");
    } catch (err) {
      doAlert("Error: " + err.message);
    }
  }

  async function acceptChallenge(challengeId) {
    await updateDoc(doc(db, "challenges", challengeId), { status: "active" });
    await loadChallenges();
  }

  async function declineChallenge(challengeId) {
    await deleteDoc(doc(db, "challenges", challengeId));
    await loadChallenges();
  }

  function doAlert(msg) {
    if (Platform.OS === "web") window.alert(msg);
    else {
      const { Alert } = require("react-native");
      Alert.alert("", msg);
    }
  }

  function timeLeft(endsAt) {
    const ms = new Date(endsAt) - new Date();
    if (ms <= 0) return "Ended";
    const days = Math.floor(ms / 86400000);
    const hours = Math.floor((ms % 86400000) / 3600000);
    if (days > 0) return `${days}d ${hours}h left`;
    return `${hours}h left`;
  }

  const isFollowing = (uid) => (profile?.following || []).includes(uid);

  const s = makeStyles(colors);

  return (
    <View style={s.screen}>
      <View style={s.header}>
        <Text style={s.heading}>Social</Text>
      </View>

      <View style={s.tabRow}>
        {["friends", "challenges"].map((t) => (
          <TouchableOpacity
            key={t}
            style={[s.tabBtn, tab === t && s.tabBtnActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[s.tabText, tab === t && s.tabTextActive]}>
              {t === "friends" ? `Friends (${friends.length})` : `Challenges (${challenges.length})`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* ===== FRIENDS TAB ===== */}
        {tab === "friends" && (
          <>
            {/* Your friend code */}
            {profile?.friendCode && (
              <View style={s.friendCodeCard}>
                <View>
                  <Text style={s.friendCodeLabel}>Your Friend Code</Text>
                  <Text style={s.friendCodeValue}>{profile.friendCode}</Text>
                </View>
                <TouchableOpacity style={s.copyBtn} onPress={copyFriendCode}>
                  <Text style={s.copyBtnText}>Copy</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Search */}
            <View style={s.card}>
              <Text style={s.cardTitle}>Find People</Text>
              <View style={s.searchRow}>
                <TextInput
                  style={[s.input, { flex: 1 }]}
                  placeholder="Name, email, or friend code"
                  placeholderTextColor={colors.placeholder}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  onSubmitEditing={searchUsers}
                />
                <TouchableOpacity style={s.searchBtn} onPress={searchUsers}>
                  <Text style={s.searchBtnText}>Search</Text>
                </TouchableOpacity>
              </View>

              {searchResults.map((u) => (
                <View key={u.uid} style={s.userRow}>
                  <View>
                    <Text style={s.userName}>{u.displayName}</Text>
                    <Text style={s.userEmail}>
                      {u.friendCode ? `#${u.friendCode}  ·  ` : ""}{u.email}
                    </Text>
                  </View>
                  {isFollowing(u.uid) ? (
                    <TouchableOpacity style={s.unfollowBtn} onPress={() => unfollowUser(u.uid)}>
                      <Text style={s.unfollowText}>Unfollow</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity style={s.followBtn} onPress={() => followUser(u.uid)}>
                      <Text style={s.followText}>Follow</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </View>

            {/* Friend list */}
            {friends.length > 0 ? (
              <View style={s.card}>
                <Text style={s.cardTitle}>Following</Text>
                {friends.map((f) => (
                  <View key={f.uid} style={s.friendRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.friendName}>{f.displayName}</Text>
                      <Text style={s.friendStat}>
                        Streak: {f.streak || 0} days
                      </Text>
                    </View>
                    <View style={s.friendActions}>
                      <TouchableOpacity
                        style={s.challengeSmallBtn}
                        onPress={() => createChallenge(f.uid, f.displayName)}
                      >
                        <Text style={s.challengeSmallText}>Challenge</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => unfollowUser(f.uid)}>
                        <Text style={s.unfollowSmallText}>Unfollow</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View style={s.emptyState}>
                <Text style={s.emptyTitle}>No friends yet</Text>
                <Text style={s.emptyText}>Search for people above to follow them!</Text>
              </View>
            )}
          </>
        )}

        {/* ===== CHALLENGES TAB ===== */}
        {tab === "challenges" && (
          <>
            {/* Pending challenges (received) */}
            {challenges.filter((c) => c.status === "pending" && c.challengedId === user.uid).length > 0 && (
              <View style={s.card}>
                <Text style={s.cardTitle}>Incoming Challenges</Text>
                {challenges
                  .filter((c) => c.status === "pending" && c.challengedId === user.uid)
                  .map((c) => (
                    <View key={c.id} style={s.challengeCard}>
                      <Text style={s.challengeTitle}>
                        {c.challengerName} challenged you!
                      </Text>
                      <Text style={s.challengeDetail}>
                        Who can do more {c.type === "workouts" ? "workouts" : `${unit} lifted`} in {c.days} days?
                      </Text>
                      <View style={s.challengeActions}>
                        <TouchableOpacity style={s.acceptBtn} onPress={() => acceptChallenge(c.id)}>
                          <Text style={s.acceptBtnText}>Accept</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={s.declineBtn} onPress={() => declineChallenge(c.id)}>
                          <Text style={s.declineBtnText}>Decline</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
              </View>
            )}

            {/* Active challenges */}
            {challenges.filter((c) => c.status === "active").length > 0 && (
              <View style={s.card}>
                <Text style={s.cardTitle}>Active Challenges</Text>
                {challenges
                  .filter((c) => c.status === "active")
                  .map((c) => {
                    const isChallenger = c.challengerId === user.uid;
                    const myScore = isChallenger ? c.challengerScore : c.challengedScore;
                    const theirScore = isChallenger ? c.challengedScore : c.challengerScore;
                    const opponentName = isChallenger ? c.challengedName : c.challengerName;

                    return (
                      <View key={c.id} style={s.challengeCard}>
                        <Text style={s.challengeTitle}>vs {opponentName}</Text>
                        <Text style={s.challengeDetail}>
                          {c.type === "workouts" ? "Most workouts" : `Most ${unit} lifted`} · {timeLeft(c.endsAt)}
                        </Text>
                        <View style={s.scoreRow}>
                          <View style={s.scoreBlock}>
                            <Text style={s.scoreName}>You</Text>
                            <Text style={[s.scoreNum, myScore > theirScore && { color: colors.primary }]}>
                              {myScore}
                            </Text>
                          </View>
                          <Text style={s.vsText}>vs</Text>
                          <View style={s.scoreBlock}>
                            <Text style={s.scoreName}>{opponentName}</Text>
                            <Text style={[s.scoreNum, theirScore > myScore && { color: colors.danger }]}>
                              {theirScore}
                            </Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
              </View>
            )}

            {/* Pending (sent) */}
            {challenges.filter((c) => c.status === "pending" && c.challengerId === user.uid).length > 0 && (
              <View style={s.card}>
                <Text style={s.cardTitle}>Sent Challenges</Text>
                {challenges
                  .filter((c) => c.status === "pending" && c.challengerId === user.uid)
                  .map((c) => (
                    <View key={c.id} style={s.challengeCard}>
                      <Text style={s.challengeDetail}>
                        Waiting for {c.challengedName} to accept...
                      </Text>
                    </View>
                  ))}
              </View>
            )}

            {challenges.length === 0 && (
              <View style={s.emptyState}>
                <Text style={s.emptyTitle}>No challenges yet</Text>
                <Text style={s.emptyText}>
                  Go to the Friends tab and challenge someone!
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { paddingTop: 55, paddingBottom: 10, paddingHorizontal: 20, backgroundColor: colors.headerBg },
    heading: { fontSize: 24, fontWeight: "800", color: colors.text },
    tabRow: { flexDirection: "row", gap: 8, paddingHorizontal: 20, paddingVertical: 10, backgroundColor: colors.headerBg },
    tabBtn: { flex: 1, backgroundColor: colors.inputBgAlt, borderRadius: 10, padding: 10, alignItems: "center", borderWidth: 2, borderColor: colors.border },
    tabBtnActive: { borderColor: colors.primary, backgroundColor: colors.addButtonBg },
    tabText: { fontSize: 13, fontWeight: "600", color: colors.textSecondary },
    tabTextActive: { color: colors.primary },
    content: { padding: 16, paddingBottom: 40 },
    friendCodeCard: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: colors.card, borderRadius: 20, padding: 20, marginBottom: 14, borderLeftWidth: 4, borderLeftColor: colors.primary, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 3 },
    friendCodeLabel: { fontSize: 12, fontWeight: "700", color: colors.textMuted, textTransform: "uppercase", letterSpacing: 0.8 },
    friendCodeValue: { fontSize: 28, fontWeight: "900", color: colors.primary, letterSpacing: 3, marginTop: 4 },
    copyBtn: { backgroundColor: colors.addButtonBg, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 18 },
    copyBtnText: { color: colors.primary, fontSize: 14, fontWeight: "700" },
    card: { backgroundColor: colors.card, borderRadius: 16, padding: 18, marginBottom: 14, shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
    cardTitle: { fontSize: 17, fontWeight: "700", color: colors.text, marginBottom: 12 },
    input: { backgroundColor: colors.inputBg, borderRadius: 10, padding: 12, fontSize: 15, borderWidth: 1, borderColor: colors.border, color: colors.text },
    searchRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
    searchBtn: { backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 16, justifyContent: "center" },
    searchBtnText: { color: colors.textInverse, fontWeight: "700", fontSize: 14 },

    // User search results
    userRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    userName: { fontSize: 15, fontWeight: "600", color: colors.text },
    userEmail: { fontSize: 12, color: colors.textMuted },
    followBtn: { backgroundColor: colors.primary, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 14 },
    followText: { color: colors.textInverse, fontWeight: "700", fontSize: 13 },
    unfollowBtn: { backgroundColor: colors.inputBgAlt, borderRadius: 16, paddingVertical: 6, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.border },
    unfollowText: { color: colors.textSecondary, fontWeight: "600", fontSize: 13 },

    // Friends
    friendRow: { flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    friendName: { fontSize: 16, fontWeight: "600", color: colors.text },
    friendStat: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
    friendActions: { flexDirection: "row", gap: 10, alignItems: "center" },
    challengeSmallBtn: { backgroundColor: colors.statGreen, borderRadius: 14, paddingVertical: 6, paddingHorizontal: 12 },
    challengeSmallText: { fontSize: 12, fontWeight: "700", color: colors.text },
    unfollowSmallText: { fontSize: 12, color: colors.danger, fontWeight: "600" },

    // Challenges
    challengeCard: { backgroundColor: colors.inputBgAlt, borderRadius: 12, padding: 14, marginBottom: 10 },
    challengeTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
    challengeDetail: { fontSize: 13, color: colors.textSecondary, marginTop: 4 },
    challengeActions: { flexDirection: "row", gap: 10, marginTop: 12 },
    acceptBtn: { flex: 1, backgroundColor: colors.primary, borderRadius: 10, padding: 10, alignItems: "center" },
    acceptBtnText: { color: colors.textInverse, fontWeight: "700" },
    declineBtn: { flex: 1, backgroundColor: colors.inputBg, borderRadius: 10, padding: 10, alignItems: "center", borderWidth: 1, borderColor: colors.border },
    declineBtnText: { color: colors.textSecondary, fontWeight: "600" },
    scoreRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 20, marginTop: 12 },
    scoreBlock: { alignItems: "center" },
    scoreName: { fontSize: 12, color: colors.textMuted },
    scoreNum: { fontSize: 28, fontWeight: "800", color: colors.text },
    vsText: { fontSize: 14, fontWeight: "700", color: colors.textMuted },

    // Empty
    emptyState: { alignItems: "center", paddingTop: 40 },
    emptyTitle: { fontSize: 20, fontWeight: "600", color: colors.text },
    emptyText: { fontSize: 15, color: colors.textMuted, textAlign: "center", marginTop: 8 },
  });
}
