
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { supabase } from '../src/supabase';
import { theme as t } from '../src/theme';

const MAX_IMAGES = 6;
const MAX_FILE_SIZE = 4.5 * 1024 * 1024;
const BUCKET = 'vehicle-images';

export default function Publicar() {
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [price, setPrice] = useState('');
  const [details, setDetails] = useState('');
  const [images, setImages] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [loading, setLoading] = useState(false);

  const field = {
    backgroundColor: t.white,
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: 12,
    padding: 13,
    fontSize: 15,
    color: t.ink,
  };

  const selectImages = async () => {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        'Permiso requerido',
        'Necesitamos acceso a tus fotografías para agregar imágenes del vehículo.'
      );
      return;
    }

    const remaining = MAX_IMAGES - images.length;

    if (remaining <= 0) {
      Alert.alert(
        'Límite alcanzado',
        `Puedes seleccionar hasta ${MAX_IMAGES} fotografías.`
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });

    if (result.canceled) return;

    setImages(current => {
      const combined = [...current, ...result.assets];
      return combined.slice(0, MAX_IMAGES);
    });
  };

  const removeImage = (index: number) => {
    setImages(current => current.filter((_, i) => i !== index));
  };

  // Comprimir la fotografía antes de subirla.
  const compressImage = async (uri: string) => {
    const qualities = [0.75, 0.6, 0.45];

    for (const quality of qualities) {
      const result = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: 1600 } }],
        {
          compress: quality,
          format: ImageManipulator.SaveFormat.JPEG,
        }
      );

      const response = await fetch(result.uri);
      const blob = await response.blob();

      if (blob.size <= MAX_FILE_SIZE) {
        return {
          uri: result.uri,
          size: blob.size,
        };
      }
    }

    throw new Error(
      'Una fotografía supera el tamaño permitido incluso después de comprimirla. Selecciona otra imagen.'
    );
  };

  const uploadImages = async (
    vehicleId: string,
    userId: string
  ) => {
    if (!supabase || images.length === 0) return;

    const records = [];

    for (let index = 0; index < images.length; index++) {
      const image = images[index];

      // Optimizar la imagen para reducir su tamaño.
      const compressed = await compressImage(image.uri);

      const response = await fetch(compressed.uri);

      if (!response.ok) {
        throw new Error(
          'No fue posible leer una de las fotografías comprimidas.'
        );
      }

      const arrayBuffer = await response.arrayBuffer();

      const filePath =
        `${userId}/${vehicleId}/${Date.now()}-${index}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(filePath, arrayBuffer, {
          contentType: 'image/jpeg',
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data: publicData } = supabase.storage
        .from(BUCKET)
        .getPublicUrl(filePath);

      records.push({
        vehicle_id: vehicleId,
        owner_id: userId,
        image_url: publicData.publicUrl,
        is_primary: index === 0,
      });
    }

    const { error: insertError } = await supabase
      .from('vehicle_images')
      .insert(records);

    if (insertError) throw insertError;
  };

  const handlePublish = async () => {
    if (!supabase) {
      Alert.alert(
        'Sin conexión',
        'Revisa la configuración de Supabase.'
      );
      return;
    }

    if (!brand.trim() || !model.trim() || !year.trim() || !price.trim()) {
      Alert.alert(
        'Datos incompletos',
        'Ingresa marca, modelo, año y precio.'
      );
      return;
    }

    const vehicleYear = Number(year);
    const vehiclePrice = Number(price.replace(/,/g, ''));

    if (
      !Number.isInteger(vehicleYear) ||
      vehicleYear < 1900 ||
      vehicleYear > new Date().getFullYear() + 1
    ) {
      Alert.alert('Año inválido', 'Verifica el año del vehículo.');
      return;
    }

    if (!Number.isFinite(vehiclePrice) || vehiclePrice <= 0) {
      Alert.alert('Precio inválido', 'Ingresa un precio válido.');
      return;
    }

    setLoading(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        Alert.alert(
          'Sesión requerida',
          'Debes iniciar sesión para registrar un vehículo.'
        );
        return;
      }

      // Crear primero el registro del vehículo.
      const { data: vehicle, error: vehicleError } = await supabase
        .from('vehicles')
        .insert({
          owner_id: user.id,
          brand: brand.trim(),
          model: model.trim(),
          vehicle_year: vehicleYear,
          price: vehiclePrice,
          description: details.trim() || null,
          source_type: 'own_inventory',
          status: 'draft',
        })
        .select('id')
        .single();

      if (vehicleError) throw vehicleError;

      // Comprimir y subir las fotografías.
      if (images.length > 0) {
        await uploadImages(vehicle.id, user.id);
      }

      Alert.alert(
        'Registro exitoso',
        images.length > 0
          ? `El vehículo y sus ${images.length} fotografías se guardaron correctamente como borrador.`
          : 'El vehículo se guardó como borrador. Puedes agregar fotografías posteriormente.',
        [
          {
            text: 'Aceptar',
            onPress: () => router.canGoBack() ? router.back() : router.replace('/'),
          },
        ]
      );

      setBrand('');
      setModel('');
      setYear('');
      setPrice('');
      setDetails('');
      setImages([]);
    } catch (error: any) {
      Alert.alert(
        'No fue posible guardar',
        error.message || 'Ocurrió un error al registrar el vehículo.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: '#F5F8FB' }}
      edges={['top', 'bottom']}
    >
      <ScrollView
        contentContainerStyle={{
          padding: 20,
          paddingBottom: 36,
          gap: 14,
          maxWidth: 720,
          width: '100%',
          alignSelf: 'center',
          flexGrow: 1,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>
          <Text style={{ color: t.blue, fontWeight: '800' }}>
            ‹ Volver
          </Text>
        </Pressable>

        <Text style={{
          fontSize: 28,
          fontWeight: '900',
          color: t.navy,
        }}>
          Registra tu vehículo
        </Text>

        <Text style={{ color: t.muted, lineHeight: 21 }}>
          Ingresa los datos y fotografías del vehículo. Se guardará
          como borrador para su revisión antes de publicarlo.
        </Text>

        <Text style={{ fontWeight: '800', color: t.ink }}>
          Marca
        </Text>
        <TextInput
          value={brand}
          onChangeText={setBrand}
          placeholder="Ej. Mazda"
          style={field}
        />

        <Text style={{ fontWeight: '800', color: t.ink }}>
          Modelo
        </Text>
        <TextInput
          value={model}
          onChangeText={setModel}
          placeholder="Ej. CX-5 Touring"
          style={field}
        />

        <Text style={{ fontWeight: '800', color: t.ink }}>
          Año
        </Text>
        <TextInput
          value={year}
          onChangeText={setYear}
          keyboardType="number-pad"
          placeholder="Ej. 2020"
          style={field}
        />

        <Text style={{ fontWeight: '800', color: t.ink }}>
          Precio en quetzales (Q)
        </Text>
        <TextInput
          value={price}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
          placeholder="Ej. 85000"
          style={field}
        />

        <Text style={{ fontWeight: '800', color: t.ink }}>
          Descripción
        </Text>
        <TextInput
          value={details}
          onChangeText={setDetails}
          multiline
          numberOfLines={4}
          placeholder="Kilometraje, transmisión, combustible, condiciones..."
          style={[
            field,
            { minHeight: 100, textAlignVertical: 'top' },
          ]}
        />

        <View style={{ gap: 10, marginTop: 8 }}>
          <Text style={{
            fontSize: 19,
            fontWeight: '900',
            color: t.navy,
          }}>
            Fotografías del vehículo
          </Text>

          <Text style={{ color: t.muted, lineHeight: 20 }}>
            Agrega hasta {MAX_IMAGES} fotografías. La primera será
            utilizada como imagen principal.
          </Text>

          <Pressable
            onPress={selectImages}
            disabled={loading || images.length >= MAX_IMAGES}
            style={{
              backgroundColor: t.sky,
              borderWidth: 1,
              borderColor: t.blue,
              borderStyle: 'dashed',
              borderRadius: 14,
              padding: 18,
              alignItems: 'center',
              gap: 7,
              opacity: images.length >= MAX_IMAGES ? 0.5 : 1,
            }}
          >
            <Text style={{
              fontSize: 30,
              color: t.blue,
            }}>
              ＋
            </Text>
            <Text style={{
              color: t.blue,
              fontWeight: '900',
            }}>
              Seleccionar fotografías
            </Text>
            <Text style={{ color: t.muted, fontSize: 12 }}>
              {images.length} de {MAX_IMAGES} seleccionadas
            </Text>
          </Pressable>

          {images.length > 0 && (
            <View style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 10,
            }}>
              {images.map((image, index) => (
                <View
                  key={`${image.uri}-${index}`}
                  style={{
                    width: '47%',
                    aspectRatio: 1,
                    borderRadius: 12,
                    overflow: 'hidden',
                    position: 'relative',
                    borderWidth: 1,
                    borderColor: t.border,
                  }}
                >
                  <Image
                    source={{ uri: image.uri }}
                    style={{
                      width: '100%',
                      height: '100%',
                    }}
                    resizeMode="cover"
                  />

                  {index === 0 && (
                    <View style={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      backgroundColor: '#087B52',
                      padding: 6,
                    }}>
                      <Text style={{
                        color: '#FFFFFF',
                        fontSize: 11,
                        fontWeight: '900',
                        textAlign: 'center',
                      }}>
                        Imagen principal
                      </Text>
                    </View>
                  )}

                  <Pressable
                    onPress={() => removeImage(index)}
                    style={{
                      position: 'absolute',
                      top: 7,
                      right: 7,
                      backgroundColor: '#FFFFFF',
                      width: 30,
                      height: 30,
                      borderRadius: 15,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{
                      color: '#D32F2F',
                      fontWeight: '900',
                    }}>
                      ✕
                    </Text>
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>

        <Pressable
          onPress={handlePublish}
          disabled={loading}
          style={{
            backgroundColor: t.blue,
            padding: 15,
            borderRadius: 12,
            alignItems: 'center',
            opacity: loading ? 0.7 : 1,
            marginTop: 8,
          }}
        >
          {loading ? (
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
            }}>
              <ActivityIndicator color={t.white} />
              <Text style={{
                color: t.white,
                fontWeight: '900',
              }}>
                Comprimiendo y guardando fotografías...
              </Text>
            </View>
          ) : (
            <Text style={{ color: t.white, fontWeight: '900' }}>
              Guardar como borrador
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
