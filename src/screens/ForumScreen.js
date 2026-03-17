import { useCallback, useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  Platform,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import {
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  arrayUnion,
  arrayRemove,
  Timestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../authContext";
import { useTheme } from "../theme";

export default function ForumScreen() {
  const { colors } = useTheme();
  const { user, profile } = useAuth();
  const [posts, setPosts] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showNewPost, setShowNewPost] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newTag, setNewTag] = useState("question");
  const [posting, setPosting] = useState(false);

  // Comment state
  const [commentingOn, setCommentingOn] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [expandedPost, setExpandedPost] = useState(null);

  // Sort, search, filter
  const [sortBy, setSortBy] = useState("hot"); // "hot", "new"
  const [searchText, setSearchText] = useState("");
  const [filterTag, setFilterTag] = useState("all"); // "all", "question", "tip", "discussion"

  useFocusEffect(
    useCallback(() => {
      loadPosts();
    }, [])
  );

  async function loadPosts() {
    try {
      const q = query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(50));
      const snap = await getDocs(q);
      const loaded = [];
      for (const docSnap of snap.docs) {
        const data = docSnap.data();
        // Load comments
        const commentsSnap = await getDocs(
          query(collection(db, "posts", docSnap.id, "comments"), orderBy("createdAt", "asc"))
        );
        const comments = commentsSnap.docs.map((c) => ({ id: c.id, ...c.data() }));
        loaded.push({ id: docSnap.id, ...data, comments });
      }
      setPosts(loaded);
    } catch (err) {
      console.log("Error loading posts:", err);
    }
  }

  async function onRefresh() {
    setRefreshing(true);
    await loadPosts();
    setRefreshing(false);
  }

  async function handleCreatePost() {
    if (!newTitle.trim()) return;
    setPosting(true);
    try {
      await addDoc(collection(db, "posts"), {
        title: newTitle.trim(),
        body: newBody.trim(),
        tag: newTag,
        authorId: user.uid,
        authorName: profile?.displayName || "Anonymous",
        upvotes: [],
        downvotes: [],
        createdAt: Timestamp.now(),
      });
      setNewTitle("");
      setNewBody("");
      setShowNewPost(false);
      await loadPosts();
    } catch (err) {
      doAlert("Error creating post: " + err.message);
    } finally {
      setPosting(false);
    }
  }

  async function handleVote(postId, type) {
    const postRef = doc(db, "posts", postId);
    try {
      if (type === "up") {
        await updateDoc(postRef, {
          upvotes: arrayUnion(user.uid),
          downvotes: arrayRemove(user.uid),
        });
      } else {
        await updateDoc(postRef, {
          downvotes: arrayUnion(user.uid),
          upvotes: arrayRemove(user.uid),
        });
      }
      await loadPosts();
    } catch (err) {
      console.log("Vote error:", err);
    }
  }

  async function handleComment(postId) {
    if (!commentText.trim()) return;
    try {
      await addDoc(collection(db, "posts", postId, "comments"), {
        text: commentText.trim(),
        authorId: user.uid,
        authorName: profile?.displayName || "Anonymous",
        createdAt: Timestamp.now(),
      });
      setCommentText("");
      setCommentingOn(null);
      await loadPosts();
    } catch (err) {
      doAlert("Error posting comment: " + err.message);
    }
  }

  async function handleDeletePost(postId) {
    const confirmed =
      Platform.OS === "web"
        ? window.confirm("Delete this post?")
        : await new Promise((res) => {
            const { Alert } = require("react-native");
            Alert.alert("Delete", "Delete this post?", [
              { text: "Cancel", onPress: () => res(false) },
              { text: "Delete", style: "destructive", onPress: () => res(true) },
            ]);
          });
    if (confirmed) {
      await deleteDoc(doc(db, "posts", postId));
      await loadPosts();
    }
  }

  function doAlert(msg) {
    if (Platform.OS === "web") window.alert(msg);
    else {
      const { Alert } = require("react-native");
      Alert.alert("", msg);
    }
  }

  // Sort posts
  // Filter by tag and search text, then sort
  const filteredPosts = posts.filter((p) => {
    if (filterTag !== "all" && p.tag !== filterTag) return false;
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      return (
        p.title?.toLowerCase().includes(q) ||
        p.body?.toLowerCase().includes(q) ||
        p.authorName?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const sortedPosts = [...filteredPosts].sort((a, b) => {
    if (sortBy === "hot") {
      const scoreA = (a.upvotes?.length || 0) - (a.downvotes?.length || 0);
      const scoreB = (b.upvotes?.length || 0) - (b.downvotes?.length || 0);
      return scoreB - scoreA;
    }
    return 0;
  });

  function timeAgo(timestamp) {
    if (!timestamp) return "";
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const seconds = Math.floor((new Date() - date) / 1000);
    if (seconds < 60) return "just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  }

  const s = makeStyles(colors);

  return (
    <View style={s.screen}>
      <View style={s.header}>
        <Text style={s.heading}>Community</Text>
        <TouchableOpacity style={s.newPostBtn} onPress={() => setShowNewPost(true)}>
          <Text style={s.newPostBtnText}>+ Post</Text>
        </TouchableOpacity>
      </View>

      {/* Search bar */}
      <View style={s.searchBar}>
        <TextInput
          style={s.searchInput}
          placeholder="Search posts..."
          placeholderTextColor={colors.placeholder}
          value={searchText}
          onChangeText={setSearchText}
        />
      </View>

      {/* Tag filters + sort */}
      <View style={s.filterRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterScroll}>
          {[
            { value: "all", label: "All" },
            { value: "question", label: "Questions" },
            { value: "tip", label: "Tips" },
            { value: "discussion", label: "Discussions" },
          ].map((t) => (
            <TouchableOpacity
              key={t.value}
              style={[s.filterChip, filterTag === t.value && s.filterChipActive]}
              onPress={() => setFilterTag(t.value)}
            >
              <Text style={[s.filterChipText, filterTag === t.value && s.filterChipTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}

          <View style={s.filterDivider} />

          {["hot", "new"].map((mode) => (
            <TouchableOpacity
              key={mode}
              style={[s.filterChip, sortBy === mode && s.filterChipActive]}
              onPress={() => setSortBy(mode)}
            >
              <Text style={[s.filterChipText, sortBy === mode && s.filterChipTextActive]}>
                {mode === "hot" ? "Top" : "New"}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {sortedPosts.length === 0 && (
          <View style={s.emptyState}>
            <Text style={s.emptyTitle}>
              {searchText.trim() || filterTag !== "all" ? "No matching posts" : "No posts yet"}
            </Text>
            <Text style={s.emptyText}>
              {searchText.trim() || filterTag !== "all"
                ? "Try a different search or filter."
                : "Be the first to start a discussion!"}
            </Text>
          </View>
        )}

        {sortedPosts.map((post) => {
          const score = (post.upvotes?.length || 0) - (post.downvotes?.length || 0);
          const userVoted = post.upvotes?.includes(user.uid) ? "up" : post.downvotes?.includes(user.uid) ? "down" : null;
          const isExpanded = expandedPost === post.id;

          return (
            <View key={post.id} style={s.postCard}>
              {/* Vote column */}
              <View style={s.voteCol}>
                <TouchableOpacity onPress={() => handleVote(post.id, "up")}>
                  <Text style={[s.voteArrow, userVoted === "up" && { color: colors.primary }]}>
                    ▲
                  </Text>
                </TouchableOpacity>
                <Text style={[s.voteScore, score > 0 && { color: colors.primary }, score < 0 && { color: colors.danger }]}>
                  {score}
                </Text>
                <TouchableOpacity onPress={() => handleVote(post.id, "down")}>
                  <Text style={[s.voteArrow, userVoted === "down" && { color: colors.danger }]}>
                    ▼
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Post content */}
              <View style={s.postContent}>
                <View style={s.postMeta}>
                  <View style={[s.tag, { backgroundColor: post.tag === "question" ? colors.statBlue : post.tag === "tip" ? colors.statGreen : colors.statOrange }]}>
                    <Text style={s.tagText}>
                      {post.tag === "question" ? "Question" : post.tag === "tip" ? "Tip" : "Discussion"}
                    </Text>
                  </View>
                  <Text style={s.metaText}>
                    {post.authorName} · {timeAgo(post.createdAt)}
                  </Text>
                </View>

                <Text style={s.postTitle}>{post.title}</Text>
                {post.body ? <Text style={s.postBody}>{post.body}</Text> : null}

                {/* Actions */}
                <View style={s.postActions}>
                  <TouchableOpacity onPress={() => {
                    setExpandedPost(isExpanded ? null : post.id);
                    setCommentingOn(null);
                  }}>
                    <Text style={s.actionText}>
                      {post.comments?.length || 0} Comments
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity onPress={() => {
                    setCommentingOn(commentingOn === post.id ? null : post.id);
                    setExpandedPost(post.id);
                  }}>
                    <Text style={s.actionText}>Reply</Text>
                  </TouchableOpacity>

                  {post.authorId === user.uid && (
                    <TouchableOpacity onPress={() => handleDeletePost(post.id)}>
                      <Text style={[s.actionText, { color: colors.danger }]}>Delete</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* Comments */}
                {isExpanded && post.comments?.length > 0 && (
                  <View style={s.commentsSection}>
                    {post.comments.map((c) => (
                      <View key={c.id} style={s.commentRow}>
                        <Text style={s.commentAuthor}>{c.authorName}</Text>
                        <Text style={s.commentText}>{c.text}</Text>
                        <Text style={s.commentTime}>{timeAgo(c.createdAt)}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Comment input */}
                {commentingOn === post.id && (
                  <View style={s.commentInput}>
                    <TextInput
                      style={s.commentTextInput}
                      placeholder="Write a reply..."
                      placeholderTextColor={colors.placeholder}
                      value={commentText}
                      onChangeText={setCommentText}
                      multiline
                    />
                    <TouchableOpacity style={s.commentSubmit} onPress={() => handleComment(post.id)}>
                      <Text style={s.commentSubmitText}>Post</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* New Post Modal */}
      <Modal visible={showNewPost} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={[s.modalContent, { backgroundColor: colors.card }]}>
            <Text style={s.modalTitle}>New Post</Text>

            <View style={s.tagRow}>
              {["question", "tip", "discussion"].map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[s.tagBtn, newTag === t && s.tagBtnActive]}
                  onPress={() => setNewTag(t)}
                >
                  <Text style={[s.tagBtnText, newTag === t && s.tagBtnTextActive]}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={s.modalInput}
              placeholder="Title"
              placeholderTextColor={colors.placeholder}
              value={newTitle}
              onChangeText={setNewTitle}
            />
            <TextInput
              style={[s.modalInput, { height: 100, textAlignVertical: "top" }]}
              placeholder="Details (optional)"
              placeholderTextColor={colors.placeholder}
              value={newBody}
              onChangeText={setNewBody}
              multiline
            />

            <View style={s.modalActions}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setShowNewPost(false)}>
                <Text style={s.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.submitBtn, posting && { opacity: 0.6 }]}
                onPress={handleCreatePost}
                disabled={posting}
              >
                <Text style={s.submitBtnText}>{posting ? "Posting..." : "Post"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 55, paddingBottom: 10, paddingHorizontal: 20, backgroundColor: colors.headerBg },
    heading: { fontSize: 24, fontWeight: "800", color: colors.text },
    newPostBtn: { backgroundColor: colors.primary, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 16 },
    newPostBtnText: { color: colors.textInverse, fontWeight: "700", fontSize: 14 },
    searchBar: { paddingHorizontal: 20, paddingVertical: 8, backgroundColor: colors.headerBg },
    searchInput: { backgroundColor: colors.inputBgAlt, borderRadius: 14, padding: 12, fontSize: 15, borderWidth: 1.5, borderColor: colors.border, color: colors.text },
    filterRow: { paddingVertical: 8, backgroundColor: colors.headerBg },
    filterScroll: { paddingHorizontal: 20, gap: 8, flexDirection: "row", alignItems: "center" },
    filterChip: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.inputBgAlt, borderWidth: 1.5, borderColor: colors.border },
    filterChipActive: { borderColor: colors.primary, backgroundColor: colors.addButtonBg },
    filterChipText: { fontSize: 13, fontWeight: "600", color: colors.textMuted },
    filterChipTextActive: { color: colors.primary },
    filterDivider: { width: 1, height: 20, backgroundColor: colors.border, marginHorizontal: 4 },
    content: { padding: 16, paddingBottom: 40 },

    // Post card
    postCard: { flexDirection: "row", backgroundColor: colors.card, borderRadius: 14, padding: 14, marginBottom: 12, shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
    voteCol: { alignItems: "center", marginRight: 12, width: 32 },
    voteArrow: { fontSize: 18, color: colors.textMuted, lineHeight: 22 },
    voteScore: { fontSize: 15, fontWeight: "800", color: colors.text, marginVertical: 2 },
    postContent: { flex: 1 },
    postMeta: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
    tag: { borderRadius: 6, paddingVertical: 2, paddingHorizontal: 8 },
    tagText: { fontSize: 11, fontWeight: "700", color: colors.text },
    metaText: { fontSize: 12, color: colors.textMuted },
    postTitle: { fontSize: 16, fontWeight: "700", color: colors.text, marginBottom: 4 },
    postBody: { fontSize: 14, color: colors.textSecondary, lineHeight: 20, marginBottom: 8 },
    postActions: { flexDirection: "row", gap: 16, marginTop: 6 },
    actionText: { fontSize: 13, fontWeight: "600", color: colors.textMuted },

    // Comments
    commentsSection: { marginTop: 12, borderTopWidth: 1, borderTopColor: colors.borderLight, paddingTop: 10 },
    commentRow: { marginBottom: 10 },
    commentAuthor: { fontSize: 12, fontWeight: "700", color: colors.primary },
    commentText: { fontSize: 14, color: colors.text, marginTop: 2 },
    commentTime: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
    commentInput: { flexDirection: "row", gap: 8, marginTop: 10, alignItems: "flex-end" },
    commentTextInput: { flex: 1, backgroundColor: colors.inputBg, borderRadius: 10, padding: 10, fontSize: 14, borderWidth: 1, borderColor: colors.border, color: colors.text, maxHeight: 80 },
    commentSubmit: { backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14 },
    commentSubmitText: { color: colors.textInverse, fontWeight: "700", fontSize: 13 },

    // Modal
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
    modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
    modalTitle: { fontSize: 22, fontWeight: "800", color: colors.text, marginBottom: 16 },
    tagRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
    tagBtn: { flex: 1, backgroundColor: colors.inputBgAlt, borderRadius: 10, padding: 10, alignItems: "center", borderWidth: 2, borderColor: colors.border },
    tagBtnActive: { borderColor: colors.primary, backgroundColor: colors.addButtonBg },
    tagBtnText: { fontSize: 13, fontWeight: "600", color: colors.textSecondary },
    tagBtnTextActive: { color: colors.primary },
    modalInput: { backgroundColor: colors.inputBg, borderRadius: 12, padding: 14, fontSize: 16, borderWidth: 1, borderColor: colors.border, color: colors.text, marginBottom: 12 },
    modalActions: { flexDirection: "row", gap: 12, marginTop: 8 },
    cancelBtn: { flex: 1, backgroundColor: colors.inputBgAlt, borderRadius: 12, padding: 14, alignItems: "center" },
    cancelBtnText: { color: colors.textSecondary, fontSize: 16, fontWeight: "600" },
    submitBtn: { flex: 1, backgroundColor: colors.primary, borderRadius: 12, padding: 14, alignItems: "center" },
    submitBtnText: { color: colors.textInverse, fontSize: 16, fontWeight: "700" },

    // Empty
    emptyState: { alignItems: "center", paddingTop: 60 },
    emptyTitle: { fontSize: 20, fontWeight: "600", color: colors.text },
    emptyText: { fontSize: 15, color: colors.textMuted, marginTop: 8 },
  });
}
