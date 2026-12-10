import { useEffect, type PropsWithChildren } from 'react';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export type MobileSidebarProps = PropsWithChildren<{
  open: boolean;
  label: string;
  onClose: () => void;
}>;

export function MobileSidebar({ open, onClose, children }: MobileSidebarProps) {
  const isDesktop = useWindowDimensions().width >= 1024;
  useEffect(() => {
    if (open && isDesktop) onClose();
  }, [open, isDesktop, onClose]);

  return (
    <Modal visible={open && !isDesktop} transparent onRequestClose={onClose}>
      <View className="flex-1 flex-row bg-black/55">
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          className="absolute inset-0"
          onPress={onClose}
        />
        <SafeAreaView accessibilityViewIsModal className="w-[85%] max-w-xs bg-panel">
          <ScrollView className="flex-1" contentContainerClassName="grow" keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
