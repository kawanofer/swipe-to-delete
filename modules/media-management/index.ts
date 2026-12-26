import { requireOptionalNativeModule } from 'expo';

interface MediaManagementModule {
  canManageMedia(): boolean;
  openManageMediaSettings(): void;
}

// Null on iOS, web, and Android builds made before this module was added.
export default requireOptionalNativeModule<MediaManagementModule>(
  'MediaManagement'
);
