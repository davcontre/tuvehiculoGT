
import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { money } from '../src/data';
import { theme as t } from '../src/theme';
import { supabase } from '../src/supabase';

type Vehicle = {
  id: string;
  brand: string;
  model: string;
  vehicle_year: number;
  price: number;
  transmission: string | null;
  source_type: string;
  status: string;
  created_at: string | null;
  image_url: string | null;
};

type VehicleImage = {
  vehicle_id: string;
  image_url: string;
  is_primary: boolean;
  created_at: string | null;
};

export default function Catalogo() {
  const [q, setQ] = useState('');
  const { status } = useLocalSearchParams<{ status?: string }>();
  const [filter, setFilter] = useState(
    status === 'transito' ? 'En importación' : 'Todos'
  );

  // Si se llega de nuevo desde «Importar», aplicar el filtro.
  useEffect(() => {
    if (status === 'transito') setFilter('En importación');
  }, [status]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [failedImages, setFailedImages] = useState<string[]>([]);

  useEffect(() => {
    let active = true;

    const loadVehicles = async () => {
      const client = supabase;

      if (!client) {
        setError('No se pudo conectar con Supabase. Revisa la configuración.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');

      try {
        // 1. Consultar vehículos publicados.
        const { data: vehicleData, error: vehicleError } = await client
          .from('vehicles')
          .select(
            'id, brand, model, vehicle_year, price, transmission, source_type, status, created_at'
          )
          .eq('status', 'published')
          .order('created_at', { ascending: false });

        if (vehicleError) throw vehicleError;

        if (!active) return;

        const publishedVehicles = vehicleData ?? [];

        if (publishedVehicles.length === 0) {
          setVehicles([]);
          return;
        }

        // 2. Consultar fotografías relacionadas.
        const vehicleIds = publishedVehicles.map(vehicle => vehicle.id);

        const { data: imageData, error: imageError } = await client
          .from('vehicle_images')
          .select('vehicle_id, image_url, is_primary, created_at')
          .in('vehicle_id', vehicleIds)
          .order('is_primary', { ascending: false })
          .order('created_at', { ascending: true });

        // Un error de fotografías no debe impedir mostrar los vehículos.
        if (imageError) {
          console.error(
            'Error consultando fotografías:',
            imageError.message
          );
        }

        if (!active) return;

        // 3. Asociar la fotografía principal a cada vehículo.
        const images = (imageData ?? []) as VehicleImage[];

        const vehiclesWithImages: Vehicle[] = publishedVehicles.map(
          vehicle => {
            const vehicleImages = images.filter(
              image => image.vehicle_id === vehicle.id && image.image_url
            );

            const primaryImage =
              vehicleImages.find(image => image.is_primary === true) ??
              vehicleImages[0];

            return {
              ...vehicle,
              image_url: primaryImage?.image_url ?? null,
            };
          }
        );

        setVehicles(vehiclesWithImages);
        setFailedImages([]);

      } catch (err: unknown) {
        console.error('Error cargando catálogo:', err);

        if (active) {
          const message =
            err instanceof Error
              ? err.message
              : 'No fue posible cargar los vehículos.';

          setError(message);
          setVehicles([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadVehicles();

    return () => {
      active = false;
    };
  }, []);

  // 4. Búsqueda y filtros.
  const list = useMemo(() => {
    return vehicles.filter(vehicle => {
      const searchableText = (
        vehicle.brand +
        ' ' +
        vehicle.model +
        ' ' +
        vehicle.vehicle_year
      ).toLowerCase();

      const matchesSearch = searchableText.includes(q.toLowerCase());

      const matchesFilter =
        filter === 'Todos' ||
        (filter === 'Venta inmediata' &&
          vehicle.source_type === 'own_inventory') ||
        (filter === 'En importación' &&
          vehicle.source_type === 'import');

      return matchesSearch && matchesFilter;
    });
  }, [vehicles, q, filter]);

  const getVehicleStatus = (sourceType: string) => {
    switch (sourceType) {
      case 'import':
        return 'En importación';
      case 'third_party':
        return 'Venta por propietario';
      default:
        return 'Disponible';
    }
  };

  const getStatusColor = (sourceType: string) => {
    return sourceType === 'import' ? t.amber : t.green;
  };

  // 5. Mostrar imagen o fotografía alternativa.
  const renderVehicleImage = (vehicle: Vehicle) => {
    const hasImage =
      vehicle.image_url &&
      !failedImages.includes(vehicle.id);

    if (hasImage) {
      return (
        <Image
          key={`${vehicle.id}-${vehicle.image_url}`}
          source={{ uri: vehicle.image_url! }}
          style={{
            width: 110,
            height: 95,
            borderRadius: 12,
            backgroundColor: t.sky,
          }}
          resizeMode="cover"
          onError={event => {
            console.error(
              `No se pudo cargar la imagen de ${vehicle.brand} ${vehicle.model}:`,
              event.nativeEvent.error
            );

            setFailedImages(previous =>
              previous.includes(vehicle.id)
                ? previous
                : [...previous, vehicle.id]
            );
          }}
        />
      );
    }

    return (
      <View
        style={{
          width: 110,
          height: 95,
          backgroundColor: t.sky,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons
          name="car-sport-outline"
          size={42}
          color={t.blue}
        />
      </View>
    );
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: '#F5F8FB' }}
      edges={['top', 'bottom']}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: 18,
          paddingBottom: 36,
          gap: 16,
          maxWidth: 1000,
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

        <Text
          style={{
            fontSize: 28,
            fontWeight: '900',
            color: t.navy,
          }}
        >
          Catálogo de vehículos
        </Text>

        <Text style={{ color: t.muted }}>
          Busca por marca, modelo o año.
        </Text>

        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Ej. Mazda, CX-5, 2021"
          style={{
            backgroundColor: t.white,
            borderColor: t.border,
            borderWidth: 1,
            borderRadius: 12,
            padding: 14,
            fontSize: 15,
          }}
        />

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          {['Todos', 'Venta inmediata', 'En importación'].map(x => (
            <Pressable
              key={x}
              onPress={() => setFilter(x)}
              style={{
                paddingVertical: 9,
                paddingHorizontal: 13,
                borderRadius: 22,
                backgroundColor: filter === x ? t.navy : t.white,
                borderColor: t.border,
                borderWidth: 1,
              }}
            >
              <Text
                style={{
                  color: filter === x ? t.white : t.ink,
                  fontWeight: '700',
                }}
              >
                {x}
              </Text>
            </Pressable>
          ))}
        </View>

        {loading && (
          <View style={{ alignItems: 'center', padding: 30, gap: 10 }}>
            <ActivityIndicator size="large" color={t.blue} />
            <Text style={{ color: t.muted }}>
              Cargando vehículos...
            </Text>
          </View>
        )}

        {!loading && error !== '' && (
          <View
            style={{
              backgroundColor: t.white,
              borderRadius: 14,
              padding: 18,
              gap: 10,
            }}
          >
            <Text style={{ color: '#B42318', fontWeight: '700' }}>
              {error}
            </Text>
          </View>
        )}

        {!loading && error === '' && list.map(vehicle => (
          <Pressable
            key={vehicle.id}
            onPress={() =>
              router.push({
                pathname: '/vehiculo/[id]',
                params: { id: vehicle.id },
              })
            }
            style={{
              backgroundColor: t.white,
              borderWidth: 1,
              borderColor: t.border,
              borderRadius: 16,
              padding: 14,
              flexDirection: 'row',
              gap: 14,
              alignItems: 'center',
            }}
          >
            {renderVehicleImage(vehicle)}

            <View style={{ flex: 1, gap: 5 }}>
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: '900',
                  color: t.ink,
                }}
              >
                {vehicle.brand} {vehicle.model}
              </Text>

              <Text style={{ color: t.muted, fontSize: 12 }}>
                {vehicle.vehicle_year}
                {vehicle.transmission
                  ? ` · ${vehicle.transmission}`
                  : ''}
              </Text>

              <Text
                style={{
                  color: getStatusColor(vehicle.source_type),
                  fontSize: 12,
                  fontWeight: '800',
                }}
              >
                {getVehicleStatus(vehicle.source_type)}
              </Text>

              <Text
                style={{
                  color: t.blue,
                  fontSize: 17,
                  fontWeight: '900',
                }}
              >
                {money(Number(vehicle.price))}
              </Text>
            </View>

            <Ionicons
              name="chevron-forward"
              size={20}
              color={t.muted}
            />
          </Pressable>
        ))}

        {!loading && error === '' && list.length === 0 && (
          <View style={{ padding: 20, alignItems: 'center', gap: 8 }}>
            <Ionicons name="car-outline" size={36} color={t.muted} />

            <Text style={{ color: t.muted, textAlign: 'center' }}>
              {vehicles.length === 0
                ? 'Todavía no hay vehículos publicados.'
                : 'No encontramos vehículos con esos filtros.'}
            </Text>
          </View>
        )}

        <Text style={{ fontSize: 11, color: t.muted }}>
          Los vehículos mostrados corresponden a publicaciones activas.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
