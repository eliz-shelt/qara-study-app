import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "../../components/button";
import { CheckboxBox } from "../../components/checkbox";
import {
  SOCIAL_CONTRACT_READ_HINT,
  socialContractParagraphs,
  toggleContractAcceptance,
} from "./model/sign-up";

/**
 * Props for the Social Contract acceptance control.
 */
export type SocialContractFieldProps = {
  /** Whether the checkbox is checked. */
  readonly accepted: boolean;
  /** Shown when sign-up is submitted without acceptance. */
  readonly error?: string | undefined;
  /** Called with the next checkbox value. */
  readonly onChange: (accepted: boolean) => void;
};

/**
 * A checkbox that can turn on only after the Social Contract popup has been opened.
 */
export function SocialContractField({
  accepted,
  error,
  onChange,
}: SocialContractFieldProps) {
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const paragraphs = socialContractParagraphs();

  /** Opens the contract and records that it has been shown. */
  function openContract(): void {
    setHasOpened(true);
    setOpen(true);
  }

  /** Closes the contract popup. */
  function closeContract(): void {
    setOpen(false);
  }

  /** Checks the box after the contract has been opened. Otherwise opens it. */
  function onToggle(): void {
    if (!hasOpened) {
      openContract();
      return;
    }
    onChange(toggleContractAcceptance(accepted, hasOpened));
  }

  return (
    <View className="gap-sm">
      <Text className="text-body text-foreground">Social Contract</Text>
      <View className="flex-row items-start gap-sm">
        <CheckboxBox
          accessibilityLabel="I accept the Social Contract"
          checked={accepted}
          onPress={onToggle}
        />
        <Text className="flex-1 text-body text-foreground">
          <Text onPress={onToggle}>I accept the </Text>
          <Text
            accessibilityRole="link"
            className="text-body text-accent underline"
            onPress={openContract}
          >
            Social Contract
          </Text>
          <Text onPress={onToggle}>.</Text>
        </Text>
      </View>
      {hasOpened ? null : (
        <Text className="text-caption text-muted">
          {SOCIAL_CONTRACT_READ_HINT}
        </Text>
      )}
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-body text-foreground"
        >
          {error}
        </Text>
      ) : null}
      <Modal
        animationType="none"
        onRequestClose={closeContract}
        transparent
        visible={open}
      >
        <View className="flex-1 justify-center px-lg" pointerEvents="auto">
          <Pressable
            accessibilityLabel="Close Social Contract"
            className="absolute bottom-0 left-0 right-0 top-0 bg-overlay"
            onPress={closeContract}
          />
          <View className="w-full gap-md rounded-md bg-background p-lg">
            <Text className="text-display text-foreground">
              Social Contract
            </Text>
            <ScrollView className="max-h-64">
              <View className="gap-md">
                {paragraphs.map((paragraph, index) => (
                  <Text className="text-body text-foreground" key={index}>
                    {paragraph}
                  </Text>
                ))}
              </View>
            </ScrollView>
            <Button label="Done" onPress={closeContract} />
          </View>
        </View>
      </Modal>
    </View>
  );
}
