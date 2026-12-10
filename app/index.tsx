
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Image,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme as t } from '../src/theme';
import { money } from '../src/data';
import { supabase } from '../src/supabase';

type Featured = {
  id: string;
  brand: string;
  model: string;
  vehicle_year: number;
  price: number;
  source_type: string;
  image_url: string | null;
};

function Action({
  icon,
  title,
  sub,
  onPress,
}: {
  icon: any;
  title: string;
  sub: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        flex: 1,
        minWidth: 145,
        backgroundColor: t.white,
        borderColor: t.border,
        borderWidth: 1,
        borderRadius: 16,
        padding: 16,
        gap: 8,
      }}
    >
      <Ionicons name={icon} size={24} color={t.blue} />
      <Text style={{ fontWeight: '800', fontSize: 15, color: t.ink }}>
        {title}
      </Text>
      <Text style={{ fontSize: 12, color: t.muted, lineHeight: 17 }}>
        {sub}
      </Text>
    </Pressable>
  );
}

export default function Home() {
  const { width } = useWindowDimensions();
  const wide = width >= 700;
  const [featured, setFeatured] = useState<Featured[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    const checkAdmin = async () => {
      if (!supabase) return;
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data } = await supabase.from('profiles').select('role').eq('id', auth.user.id).single();
      if (active) setIsAdmin(data?.role === 'admin');
    };
    checkAdmin();
    return () => { active = false; };
  }, []);

  // Vehículos destacados: las tres publicaciones más recientes.
  useEffect(() => {
    let active = true;

    const load = async () => {
      if (!supabase) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('vehicles')
        .select('id, brand, model, vehicle_year, price, source_type')
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .limit(3);

      if (!active) return;

      if (error || !data || data.length === 0) {
        if (error) console.error('Error cargando destacados:', error.message);
        setFeatured([]);
        setLoading(false);
        return;
      }

      const { data: images } = await supabase
        .from('vehicle_images')
        .select('vehicle_id, image_url, is_primary, created_at')
        .in('vehicle_id', data.map(v => v.id))
        .order('is_primary', { ascending: false })
        .order('created_at', { ascending: true });

      if (!active) return;

      setFeatured(
        data.map(v => ({
          ...v,
          image_url:
            (images ?? []).find(i => i.vehicle_id === v.id && i.image_url)
              ?.image_url ?? null,
        }))
      );
      setLoading(false);
    };

    load();

    return () => {
      active = false;
    };
  }, []);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: '#F5F8FB' }}
      edges={['top', 'right', 'bottom', 'left']}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: wide ? 28 : 18,
          paddingBottom: 36,
          maxWidth: 1100,
          width: '100%',
          alignSelf: 'center',
          gap: 22,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <View>
            <Text
              style={{
                fontSize: 26,
                fontWeight: '900',
                letterSpacing: -0.8,
                color: t.navy,
              }}
            >
              tuvehiculo<Text style={{ color: t.blue }}>GT</Text>
            </Text>
            <Text style={{ color: t.muted, fontSize: 12, letterSpacing: 1 }}>
              COMPRA, VENDE, IMPORTA
            </Text>
          </View>

          <Pressable
            onPress={() => router.push('/cuenta')}
            style={{
              padding: 11,
              borderRadius: 30,
              backgroundColor: t.white,
              borderWidth: 1,
              borderColor: t.border,
            }}
          >
            <Ionicons name="person-outline" size={22} color={t.navy} />
          </Pressable>
        </View>

        <View
          style={{
            backgroundColor: t.navy,
            borderRadius: 22,
            padding: 24,
            gap: 12,
            overflow: 'hidden',
          }}
        >
          <Text
            style={{
              color: '#8FD5FF',
              fontWeight: '800',
              fontSize: 12,
              letterSpacing: 1.4,
            }}
          >
            TU PRÓXIMO VEHÍCULO EMPIEZA AQUÍ
          </Text>

          <Text
            style={{
              fontSize: wide ? 34 : 29,
              lineHeight: wide ? 40 : 35,
              fontWeight: '900',
              color: t.white,
              maxWidth: 600,
            }}
          >
            Encuentra tu próximo vehículo.
          </Text>

          <Text
            style={{
              color: '#E0EDF7',
              fontSize: 15,
              lineHeight: 22,
              maxWidth: 560,
            }}
          >
            Compra, vende e importa con una experiencia más sencilla y
            transparente.
          </Text>

          <Pressable
            onPress={() => router.push('/catalogo')}
            style={{
              backgroundColor: t.blue,
              alignSelf: 'flex-start',
              paddingVertical: 12,
              paddingHorizontal: 17,
              borderRadius: 10,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Text style={{ color: t.white, fontWeight: '800' }}>
              Explorar vehículos
            </Text>
            <Ionicons name="arrow-forward" size={16} color={t.white} />
          </Pressable>
        </View>

        <View style={{ gap: 12 }}>
          <Text style={{ fontSize: 20, fontWeight: '900', color: t.ink }}>
            ¿Qué quieres hacer?
          </Text>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <Action
              icon="car-sport-outline"
              title="Comprar"
              sub="Explora vehículos disponibles"
              onPress={() => router.push('/catalogo')}
            />
            <Action
              icon="camera-outline"
              title="Vender"
              sub="Prepara tu publicación"
              onPress={() => router.push('/publicar')}
            />
            <Action
              icon="boat-outline"
              title="Importar"
              sub="Explora vehículos de subasta para importar"
              onPress={() => router.push('/importar' as any)}
            />
            <Action
              icon="time-outline"
              title="Seguimiento"
              sub="Consulta el estado de tu importación"
              onPress={() => router.push('/seguimiento' as any)}
            />
            {isAdmin && (
              <Action
                icon="settings-outline"
                title="Administrar importaciones"
                sub="Gestiona lotes y seguimiento de clientes"
                onPress={() => router.push('/admin-importaciones' as any)}
              />
            )}
            <Action
              icon="hammer-outline"
              title="Subastas"
              sub="Módulo planificado · próximamente"
              onPress={() => router.push('/subastas')}
            />
          </View>
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={{ fontSize: 20, fontWeight: '900', color: t.ink }}>
            Vehículos destacados
          </Text>

          <Pressable onPress={() => router.push('/catalogo')}>
            <Text style={{ color: t.blue, fontWeight: '800' }}>
              Ver todos
            </Text>
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {loading && <ActivityIndicator color={t.blue} />}

          {!loading && featured.length === 0 && (
            <Text style={{ color: t.muted }}>
              Todavía no hay vehículos publicados.
            </Text>
          )}

          {featured.map((v) => {
            const imported = v.source_type === 'import';

            return (
              <Pressable
                key={v.id}
                onPress={() =>
                  router.push({
                    pathname: '/vehiculo/[id]',
                    params: { id: v.id },
                  })
                }
                style={{
                  flex: 1,
                  minWidth: wide ? 220 : 280,
                  backgroundColor: t.white,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: t.border,
                  overflow: 'hidden',
                }}
              >
                <View
                  style={{
                    height: 115,
                    backgroundColor: t.sky,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {v.image_url ? (
                    <Image
                      source={{ uri: v.image_url }}
                      style={{ width: '100%', height: 115 }}
                      resizeMode="cover"
                    />
                  ) : (
                    <Ionicons
                      name="car-sport-outline"
                      size={54}
                      color={t.blue}
                    />
                  )}
                  <View
                    style={{
                      position: 'absolute',
                      top: 10,
                      left: 10,
                      backgroundColor: imported ? '#FFF0D8' : '#E1F6EC',
                      paddingHorizontal: 9,
                      paddingVertical: 5,
                      borderRadius: 20,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '800',
                        color: imported ? t.amber : t.green,
                      }}
                    >
                      {imported ? 'En importación' : 'Disponible'}
                    </Text>
                  </View>
                </View>
                <View style={{ padding: 14, gap: 5 }}>
                  <Text
                    style={{ fontWeight: '800', fontSize: 16, color: t.ink }}
                  >
                    {v.brand} {v.model}
                  </Text>
                  <Text style={{ color: t.muted, fontSize: 12 }}>
                    {v.vehicle_year}
                  </Text>
                  <Text
                    style={{ fontWeight: '900', fontSize: 18, color: t.blue }}
                  >
                    {money(Number(v.price))}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}
