
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  Alert,
  ActivityIndicator,
  Image,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../src/supabase';
import { money } from '../../src/data';
import { theme as t } from '../../src/theme';

type Vehicle = {
  id: string;
  owner_id: string | null;
  brand: string;
  model: string;
  vehicle_year: number;
  price: number;
  mileage: number | null;
  transmission: string | null;
  fuel_type: string | null;
  description: string | null;
  source_type: string;
  status: string;
};

type VehicleImage = {
  id: string;
  image_url: string;
  is_primary: boolean;
  created_at: string | null;
};

export default function VehicleDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();

  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [images, setImages] = useState<VehicleImage[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [price, setPrice] = useState('');
  const [mileage, setMileage] = useState('');
  const [transmission, setTransmission] = useState('');
  const [fuelType, setFuelType] = useState('');
  const [description, setDescription] = useState('');

  const isOwner =
    !!session &&
    !!vehicle &&
    vehicle.owner_id === session.user.id;

  const imageWidth = Math.min(width - 40, 760);

  const loadVehicle = useCallback(async () => {
    if (!supabase || !id) {
      setLoading(false);
      return;
    }

    setLoading(true);

    const { data, error } = await supabase
      .from('vehicles')
      .select(
        'id, owner_id, brand, model, vehicle_year, price, mileage, transmission, fuel_type, description, source_type, status'
      )
      .eq('id', id)
      .maybeSingle();

    if (error) {
      Alert.alert('Error', 'No fue posible consultar el vehículo.');
      setVehicle(null);
      setImages([]);
      setLoading(false);
      return;
    }

    if (!data) {
      setVehicle(null);
      setImages([]);
      setLoading(false);
      return;
    }

    setVehicle(data as Vehicle);

    // Consultar todas las fotografías relacionadas con este vehículo.
    const { data: imageData, error: imageError } = await supabase
      .from('vehicle_images')
      .select('id, image_url, is_primary, created_at')
      .eq('vehicle_id', data.id)
      .order('is_primary', { ascending: false })
      .order('created_at', { ascending: true });

    if (imageError) {
      console.error('Error al consultar fotografías:', imageError);
      setImages([]);
    } else {
      // Descartar registros sin URL y evitar imágenes repetidas.
      const uniqueImages = new Map<string, VehicleImage>();

      (imageData ?? []).forEach((image) => {
        if (image.image_url) {
          uniqueImages.set(image.image_url, image as VehicleImage);
        }
      });

      setImages(Array.from(uniqueImages.values()));
    }

    setLoading(false);
  }, [id]);

  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, currentSession) => {
        setSession(currentSession);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    loadVehicle();
  }, [loadVehicle]);

  useEffect(() => {
    if (!vehicle) return;

    setBrand(vehicle.brand);
    setModel(vehicle.model);
    setYear(String(vehicle.vehicle_year));
    setPrice(String(vehicle.price));
    setMileage(vehicle.mileage == null ? '' : String(vehicle.mileage));
    setTransmission(vehicle.transmission ?? '');
    setFuelType(vehicle.fuel_type ?? '');
    setDescription(vehicle.description ?? '');
  }, [vehicle]);

  const cancelEdit = () => {
    if (vehicle) {
      setBrand(vehicle.brand);
      setModel(vehicle.model);
      setYear(String(vehicle.vehicle_year));
      setPrice(String(vehicle.price));
      setMileage(vehicle.mileage == null ? '' : String(vehicle.mileage));
      setTransmission(vehicle.transmission ?? '');
      setFuelType(vehicle.fuel_type ?? '');
      setDescription(vehicle.description ?? '');
    }

    setEditing(false);
  };

  const saveChanges = async () => {
    if (!supabase || !vehicle || !isOwner) {
      Alert.alert('Acceso denegado', 'No puedes editar este vehículo.');
      return;
    }

    const parsedYear = Number(year);
    const parsedPrice = Number(price);
    const parsedMileage =
      mileage.trim() === '' ? null : Number(mileage);

    if (!brand.trim() || !model.trim()) {
      Alert.alert('Datos incompletos', 'Ingresa marca y modelo.');
      return;
    }

    if (
      !Number.isInteger(parsedYear) ||
      parsedYear < 1900 ||
      parsedYear > new Date().getFullYear() + 1
    ) {
      Alert.alert('Año inválido', 'Verifica el año del vehículo.');
      return;
    }

    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      Alert.alert('Precio inválido', 'Ingresa un precio válido.');
      return;
    }

    if (
      parsedMileage !== null &&
      (!Number.isInteger(parsedMileage) || parsedMileage < 0)
    ) {
      Alert.alert('Kilometraje inválido', 'Ingresa un kilometraje válido.');
      return;
    }

    setSaving(true);

    const { data, error } = await supabase
      .from('vehicles')
      .update({
        brand: brand.trim(),
        model: model.trim(),
        vehicle_year: parsedYear,
        price: parsedPrice,
        mileage: parsedMileage,
        transmission: transmission.trim() || null,
        fuel_type: fuelType.trim() || null,
        description: description.trim() || null,
      })
      .eq('id', vehicle.id)
      .eq('owner_id', session!.user.id)
      .select(
        'id, owner_id, brand, model, vehicle_year, price, mileage, transmission, fuel_type, description, source_type, status'
      )
      .maybeSingle();

    setSaving(false);

    if (error) {
      Alert.alert(
        'No se pudieron guardar los cambios',
        'Verifica tu conexión y los permisos de edición.'
      );
      return;
    }

    if (!data) {
      Alert.alert(
        'Sin cambios',
        'No se actualizó el vehículo. Comprueba que todavía seas su propietario.'
      );
      return;
    }

    setVehicle(data as Vehicle);
    setEditing(false);

    Alert.alert('Cambios guardados', 'El vehículo se actualizó correctamente.');
  };

  const fieldStyle = {
    backgroundColor: t.white,
    borderColor: t.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: 13,
    fontSize: 15,
    color: t.ink,
  };

  const renderField = (
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    placeholder: string,
    numeric = false,
    multiline = false
  ) => (
    <View style={{ gap: 7 }}>
      <Text style={{ color: t.ink, fontWeight: '800' }}>
        {label}
      </Text>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        keyboardType={numeric ? 'numeric' : 'default'}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={{
          ...fieldStyle,
          minHeight: multiline ? 105 : undefined,
        }}
      />
    </View>
  );

  // Cambiar el estado de publicación (solo el propietario).
  const changeStatus = async (nextStatus: 'published' | 'paused' | 'sold') => {
    if (!supabase || !vehicle || !isOwner) {
      Alert.alert('Acceso denegado', 'No puedes cambiar este vehículo.');
      return;
    }

    setSaving(true);

    const { data, error } = await supabase
      .from('vehicles')
      .update({ status: nextStatus })
      .eq('id', vehicle.id)
      .eq('owner_id', session!.user.id)
      .select('status')
      .maybeSingle();

    setSaving(false);

    if (error || !data) {
      Alert.alert(
        'No fue posible cambiar el estado',
        error?.message || 'Verifica tus permisos e inténtalo de nuevo.'
      );
      return;
    }

    setVehicle({ ...vehicle, status: data.status });
  };

  const statusActions: { label: string; next: 'published' | 'paused' | 'sold' }[] =
    !vehicle || vehicle.status === 'sold'
      ? []
      : vehicle.status === 'published'
        ? [
            { label: 'Pausar publicación', next: 'paused' },
            { label: 'Marcar como vendido', next: 'sold' },
          ]
        : [{ label: 'Publicar en el catálogo', next: 'published' }];

  if (loading) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: '#F5F8FB',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 12,
        }}
        edges={['top', 'bottom']}
      >
        <ActivityIndicator size="large" color={t.blue} />
        <Text style={{ color: t.muted }}>Cargando vehículo...</Text>
      </SafeAreaView>
    );
  }

  if (!vehicle) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: '#F5F8FB',
          padding: 20,
        }}
        edges={['top', 'bottom']}
      >
        <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>
          <Text style={{ color: t.blue, fontWeight: '800' }}>
            ‹ Volver
          </Text>
        </Pressable>

        <View
          style={{
            flex: 1,
            justifyContent: 'center',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Ionicons name="car-outline" size={50} color={t.muted} />

          <Text style={{ color: t.ink, fontSize: 18, fontWeight: '900' }}>
            Vehículo no disponible
          </Text>

          <Text style={{ color: t.muted, textAlign: 'center' }}>
            No encontramos este vehículo o no tienes permiso para consultarlo.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const statusLabel: Record<string, string> = {
    draft: 'Borrador',
    published: 'Publicado',
    paused: 'Pausado',
    sold: 'Vendido',
  };

  const statusColor =
    vehicle.status === 'published'
      ? t.green
      : vehicle.status === 'paused'
        ? t.amber
        : t.muted;

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: '#F5F8FB' }}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: 20,
          paddingBottom: 36,
          gap: 16,
          maxWidth: 850,
          width: '100%',
          alignSelf: 'center',
          flexGrow: 1,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>
          <Text style={{ color: t.blue, fontWeight: '800' }}>
            ‹ Volver
          </Text>
        </Pressable>

        {!editing && (
          <>
            {/* Galería de fotografías */}
            {images.length > 0 ? (
              <View style={{ gap: 10 }}>
                <ScrollView
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  nestedScrollEnabled
                  contentContainerStyle={{ gap: 10 }}
                >
                  {images.map((image, index) => (
                    <View
                      key={image.id}
                      style={{
                        width: imageWidth,
                        height: 250,
                        borderRadius: 18,
                        overflow: 'hidden',
                        backgroundColor: t.sky,
                      }}
                    >
                      <Image
                        source={{ uri: image.image_url }}
                        style={{
                          width: '100%',
                          height: '100%',
                        }}
                        resizeMode="cover"
                        onError={(event) => {
                          console.error(
                            'No se pudo cargar la imagen:',
                            image.image_url,
                            event.nativeEvent.error
                          );
                        }}
                      />

                      {image.is_primary && (
                        <View
                          style={{
                            position: 'absolute',
                            top: 12,
                            left: 12,
                            backgroundColor: t.navy,
                            paddingHorizontal: 11,
                            paddingVertical: 6,
                            borderRadius: 20,
                          }}
                        >
                          <Text
                            style={{
                              color: t.white,
                              fontSize: 11,
                              fontWeight: '800',
                            }}
                          >
                            FOTO PRINCIPAL
                          </Text>
                        </View>
                      )}

                      <View
                        style={{
                          position: 'absolute',
                          bottom: 12,
                          right: 12,
                          backgroundColor: 'rgba(0,0,0,0.65)',
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: 20,
                        }}
                      >
                        <Text
                          style={{
                            color: '#FFFFFF',
                            fontSize: 12,
                            fontWeight: '800',
                          }}
                        >
                          {index + 1} / {images.length}
                        </Text>
                      </View>
                    </View>
                  ))}
                </ScrollView>

                <Text
                  style={{
                    color: t.muted,
                    fontSize: 12,
                    textAlign: 'center',
                  }}
                >
                  Desliza las fotografías hacia los lados para ver el vehículo.
                </Text>
              </View>
            ) : (
              <View
                style={{
                  height: 210,
                  borderRadius: 20,
                  backgroundColor: t.sky,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <Ionicons
                  name="car-sport-outline"
                  size={85}
                  color={t.blue}
                />
                <Text style={{ color: t.muted, fontSize: 12 }}>
                  No hay fotografías disponibles.
                </Text>
              </View>
            )}
          </>
        )}

        {!editing ? (
          <>
            <Text style={{ fontSize: 28, fontWeight: '900', color: t.navy }}>
              {vehicle.brand} {vehicle.model}
            </Text>

            <Text style={{ fontSize: 24, fontWeight: '900', color: t.blue }}>
              {money(Number(vehicle.price))}
            </Text>

            <Text style={{ color: statusColor, fontWeight: '800' }}>
              {statusLabel[vehicle.status] ?? vehicle.status}
            </Text>

            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              {[
                ['Año', String(vehicle.vehicle_year)],
                [
                  'Kilometraje',
                  vehicle.mileage == null
                    ? 'No especificado'
                    : `${vehicle.mileage.toLocaleString('es-GT')} km`,
                ],
                ['Transmisión', vehicle.transmission || 'No especificada'],
                ['Combustible', vehicle.fuel_type || 'No especificado'],
              ].map(([label, value]) => (
                <View
                  key={label}
                  style={{
                    minWidth: 130,
                    flex: 1,
                    backgroundColor: t.white,
                    borderColor: t.border,
                    borderWidth: 1,
                    borderRadius: 12,
                    padding: 13,
                  }}
                >
                  <Text style={{ fontSize: 12, color: t.muted }}>
                    {label}
                  </Text>

                  <Text
                    style={{
                      fontWeight: '800',
                      color: t.ink,
                      marginTop: 5,
                    }}
                  >
                    {value}
                  </Text>
                </View>
              ))}
            </View>

            <Text style={{ fontSize: 18, fontWeight: '900', color: t.ink }}>
              Descripción
            </Text>

            <Text style={{ fontSize: 15, lineHeight: 23, color: t.muted }}>
              {vehicle.description || 'Sin descripción registrada.'}
            </Text>

            {isOwner && (
              <Pressable
                onPress={() => setEditing(true)}
                style={{
                  backgroundColor: t.blue,
                  borderRadius: 12,
                  padding: 15,
                  alignItems: 'center',
                  flexDirection: 'row',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <Ionicons name="create-outline" size={20} color={t.white} />
                <Text style={{ color: t.white, fontWeight: '900' }}>
                  Editar vehículo
                </Text>
              </Pressable>
            )}

            {isOwner &&
              statusActions.map(action => (
                <Pressable
                  key={action.next}
                  disabled={saving}
                  onPress={() => changeStatus(action.next)}
                  style={{
                    backgroundColor: t.white,
                    borderColor: t.blue,
                    borderWidth: 1,
                    borderRadius: 12,
                    padding: 15,
                    alignItems: 'center',
                    opacity: saving ? 0.6 : 1,
                  }}
                >
                  <Text style={{ color: t.blue, fontWeight: '900' }}>
                    {action.label}
                  </Text>
                </Pressable>
              ))}

            {!isOwner && vehicle.status === 'published' && (
              <Pressable
                onPress={() =>
                  Alert.alert(
                    'Contacto',
                    'En la siguiente etapa configuraremos el contacto directo con el vendedor.'
                  )
                }
                style={{
                  backgroundColor: t.blue,
                  borderRadius: 12,
                  padding: 15,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: t.white, fontWeight: '900' }}>
                  Consultar por este vehículo
                </Text>
              </Pressable>
            )}
          </>
        ) : (
          <>
            <Text style={{ fontSize: 25, fontWeight: '900', color: t.navy }}>
              Editar vehículo
            </Text>

            <Text style={{ color: t.muted, lineHeight: 21 }}>
              Actualiza la información de tu vehículo. Su estado de publicación
              se conservará.
            </Text>

            {renderField('Marca', brand, setBrand, 'Ej. Mazda')}
            {renderField('Modelo', model, setModel, 'Ej. CX-5')}
            {renderField('Año', year, setYear, 'Ej. 2020', true)}
            {renderField('Precio en quetzales', price, setPrice, 'Ej. 75000', true)}
            {renderField('Kilometraje', mileage, setMileage, 'Ej. 45000', true)}
            {renderField('Transmisión', transmission, setTransmission, 'Ej. Automática')}
            {renderField('Combustible', fuelType, setFuelType, 'Ej. Gasolina')}

            {renderField(
              'Descripción',
              description,
              setDescription,
              'Describe las características del vehículo...',
              false,
              true
            )}

            <Pressable
              onPress={saveChanges}
              disabled={saving}
              style={{
                backgroundColor: t.blue,
                borderRadius: 12,
                padding: 15,
                alignItems: 'center',
              }}
            >
              {saving ? (
                <ActivityIndicator color={t.white} />
              ) : (
                <Text style={{ color: t.white, fontWeight: '900' }}>
                  Guardar cambios
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={cancelEdit}
              disabled={saving}
              style={{
                backgroundColor: t.white,
                borderColor: t.border,
                borderWidth: 1,
                borderRadius: 12,
                padding: 15,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: t.ink, fontWeight: '800' }}>
                Cancelar
              </Text>
            </Pressable>
          </>
        )}

        <Text style={{ fontSize: 11, color: t.muted }}>
          tuvehiculoGT · Compra, vende, importa.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
