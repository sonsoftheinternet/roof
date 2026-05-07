import { useDeferredValue, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";

import { api } from "@/convex/_generated/api";
import { EmptyState } from "@/components/empty-state";
import { BuilderMap } from "@/components/builder-map";
import { BatchBadges } from "@/components/batch-badges";
import { MentionText } from "@/components/mention-text";
import { ProfileUsername } from "@/components/profile-username";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { useQuery } from "@/lib/convex";
import { colors, layout } from "@/lib/theme";

export default function MapTabScreen() {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const members = useQuery(api.map.listMembers, { search: deferredSearch });
  const mappableMembers = useMemo(
    () =>
      (members ?? []).filter(
        (
          member,
        ): member is typeof member & { cityLat: number; cityLng: number } =>
          member.cityLat !== undefined && member.cityLng !== undefined,
      ),
    [members],
  );

  const initialRegion = useMemo(() => {
    const first = mappableMembers[0];

    if (!first) {
      return {
        latitude: 20,
        longitude: 0,
        latitudeDelta: 70,
        longitudeDelta: 70,
      };
    }

    return {
      latitude: first.cityLat,
      longitude: first.cityLng,
      latitudeDelta: 18,
      longitudeDelta: 18,
    };
  }, [mappableMembers]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Text style={styles.title}>Find builders by city.</Text>
        <Text style={styles.copy}>
          Pins show only home-city locations in v1, never exact addresses.
        </Text>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setSearch}
          placeholder="Search by city or member"
          placeholderTextColor={colors.muted}
          style={styles.input}
          value={search}
        />
      </View>

      <BuilderMap
        initialRegion={initialRegion}
        members={mappableMembers}
      />

      <View style={styles.list}>
        {members?.length ? (
          members.map((member) => (
            <View key={member._id} style={styles.memberRow}>
              <View style={styles.memberMain}>
                <View style={styles.memberIdentity}>
                  <View style={styles.memberTitleRow}>
                    <Text style={styles.memberName}>{member.displayName}</Text>
                    <BatchBadges
                      batches={member.batches ?? []}
                      badgeTypes={member.badgeTypes ?? []}
                      compact
                    />
                  </View>
                  <Text style={styles.memberMeta}>
                    <ProfileUsername
                      username={member.username}
                      muted
                      style={styles.memberMetaUsername}
                    />{" "}
                    - {member.cityName}
                  </Text>
                  {member.bio ? (
                    <MentionText
                      text={member.bio}
                      style={styles.memberBio}
                      numberOfLines={2}
                    />
                  ) : null}
                </View>
                <View style={styles.memberActions}>
                  <Pressable
                    accessibilityRole="link"
                    onPress={() =>
                      router.push({
                        pathname: "/(protected)/member/[username]",
                        params: { username: member.username },
                      })
                    }
                    style={({ pressed }) => [
                      styles.profileLink,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Text style={styles.profileLinkText}>Profile</Text>
                  </Pressable>
                  <WhatsAppButton phone={member.phone} label="WhatsApp" compact />
                </View>
              </View>
            </View>
          ))
        ) : (
          <EmptyState
            title="No builders match this search"
            description="Try another city or member name."
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    alignSelf: "center",
    maxWidth: layout.feedMaxWidth,
    padding: layout.pagePadding,
    width: "100%",
    gap: 16,
  },
  hero: {
    paddingVertical: 10,
    gap: 8,
  },
  title: {
    color: colors.ink,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700",
  },
  copy: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    color: colors.ink,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  list: {
    gap: 0,
  },
  memberRow: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    paddingVertical: 16,
  },
  memberMain: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 16,
    justifyContent: "space-between",
  },
  memberIdentity: {
    flex: 1,
    gap: 8,
    minWidth: 0,
  },
  memberTitleRow: {
    alignItems: "baseline",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingBottom: 4,
  },
  memberName: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "700",
  },
  memberMeta: {
    color: colors.muted,
    fontSize: 13,
  },
  memberMetaUsername: {
    color: colors.muted,
    fontSize: 13,
  },
  memberBio: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  memberActions: {
    alignItems: "flex-end",
    gap: 8,
  },
  profileLink: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: 6,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  profileLinkText: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.86,
  },
});
