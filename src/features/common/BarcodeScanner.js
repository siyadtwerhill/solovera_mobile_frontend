import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Camera, X } from "lucide-react-native";
import { fontFamily, useTheme } from "../../theme";

const BARCODE_TYPES = ["ean13", "ean8", "upc_a", "upc_e", "code128", "code39", "qr"];

export default function BarcodeScanner({ visible, onClose, onScan }) {
  const theme = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(null);
  const handled = useRef(false);

  useEffect(() => {
    if (!visible) return;
    handled.current = false;
    setScanned(null);
    if (permission && !permission.granted) requestPermission().catch(() => {});
  }, [visible, permission]);

  const handleScanned = ({ data }) => {
    if (handled.current || !data) return;
    handled.current = true;
    setScanned(data);
    onScan?.(data);
  };

  const scanAgain = () => { handled.current = false; setScanned(null); };

  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,.72)", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <View style={{ width: "100%", maxWidth: 420, backgroundColor: theme.surface, borderRadius: 18, borderWidth: 1, borderColor: theme.border, padding: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Camera size={19} color={theme.primaryDark} />
            <Text style={{ color: theme.text, fontFamily: fontFamily.bold, fontSize: 16 }}>Scan barcode</Text>
          </View>
          <Pressable accessibilityLabel="Close scanner" onPress={onClose} style={{ width: 34, height: 34, borderRadius: 10, borderWidth: 1, borderColor: theme.border, alignItems: "center", justifyContent: "center" }}>
            <X size={16} color={theme.muted} />
          </Pressable>
        </View>

        <View style={{ height: 300, borderRadius: 14, overflow: "hidden", backgroundColor: theme.page, alignItems: "center", justifyContent: "center" }}>
          {permission === null ? <Text style={{ color: theme.muted, fontFamily: fontFamily.medium, fontSize: 13 }}>Requesting camera…</Text>
            : !permission.granted ? <View style={{ alignItems: "center", padding: 20 }}>
              <Text style={{ color: theme.coral, fontFamily: fontFamily.semibold, fontSize: 13, textAlign: "center" }}>Camera access is needed to scan barcodes.</Text>
              <Pressable onPress={() => requestPermission().catch(() => {})} style={{ marginTop: 12, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: theme.primary }}>
                <Text style={{ color: theme.onPrimary, fontFamily: fontFamily.bold, fontSize: 12 }}>Allow camera</Text>
              </Pressable>
            </View>
            : scanned ? <View style={{ alignItems: "center", padding: 18 }}>
              <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 13 }}>Barcode detected</Text>
              <Text style={{ color: theme.primaryDark, fontFamily: fontFamily.bold, fontSize: 16, marginTop: 6 }}>{scanned}</Text>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
                <Pressable onPress={scanAgain} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: theme.border }}>
                  <Text style={{ color: theme.text, fontFamily: fontFamily.semibold, fontSize: 12 }}>Scan again</Text>
                </Pressable>
                <Pressable onPress={onClose} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, backgroundColor: theme.primary }}>
                  <Text style={{ color: theme.onPrimary, fontFamily: fontFamily.bold, fontSize: 12 }}>Done</Text>
                </Pressable>
              </View>
            </View>
            : <CameraView style={{ flex: 1, width: "100%" }} facing="back"
              barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
              onBarcodeScanned={handleScanned} />}
        </View>

        <Text style={{ color: theme.muted, fontFamily: fontFamily.regular, fontSize: 11, textAlign: "center", marginTop: 10 }}>
          {scanned ? "Check the message above the product list for the result." : "Point the camera at a product barcode"}
        </Text>
      </View>
    </View>
  </Modal>;
}
