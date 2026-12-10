
import React, { useCallback, useEffect, useState } from 'react';

import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
} from 'react-native';

import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Session } from '@supabase/supabase-js';

import { supabase } from '../src/supabase';
import { theme as t } from '../src/theme';
import { money } from '../src/data';

type Vehicle = {
  id: string;
  brand: string;
  model: string;
  vehicle_year: number;
  price: number;
  source_type: string;
  status: string;
  created_at: string | null;
};

export default function Cuenta() {
  const params = useLocalSearchParams<{ returnTo?: string | string[] }>();
  const returnTo = Array.isArray(params.returnTo) ? params.returnTo[0] : params.returnTo;
  const goAfterAuth = () => {
    const destination = returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/';
    router.replace(destination as any);
  };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');

  const [myVehicles, setMyVehicles] = useState<Vehicle[]>([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(false);
  const [vehiclesError, setVehiclesError] = useState('');

  // Cargar vehículos registrados por el usuario
  const loadMyVehicles = useCallback(async () => {
    if (!supabase || !session) return;

    setVehiclesLoading(true);
    setVehiclesError('');

    try {
      const { data, error } = await supabase
        .from('vehicles')
        .select(
          'id, brand, model, vehicle_year, price, source_type, status, created_at'
        )
        .eq('owner_id', session.user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setMyVehicles((data ?? []) as Vehicle[]);
    } catch (error: any) {
      setVehiclesError('No fue posible cargar tus vehículos.');
      setMyVehicles([]);
    } finally {
      setVehiclesLoading(false);
    }
  }, [session]);

  // Verificar sesión y escuchar cambios de autenticación
  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        Alert.alert('Error', error.message);
        return;
      }

      setSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, currentSession) => {
        setSession(currentSession);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  // Actualizar vehículos cuando cambia la sesión
  useEffect(() => {
    if (session) {
      loadMyVehicles();
    } else {
      setMyVehicles([]);
    }
  }, [session, loadMyVehicles]);

  // Inicio de sesión y registro
  const handleAuth = async () => {
    if (!supabase) {
      Alert.alert(
        'Sin conexión',
        'Revisa la configuración de Supabase en el archivo .env.'
      );
      return;
    }

    if (!email.trim() || !password.trim()) {
      Alert.alert('Datos incompletos', 'Ingresa tu correo y contraseña.');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Contraseña inválida', 'Utiliza al menos 6 caracteres.');
      return;
    }

    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
        });

        if (error) throw error;

        if (data.session) {
          Alert.alert(
            'Cuenta creada',
            'Tu cuenta de tuvehiculoGT está lista.'
          );

          goAfterAuth();
        } else {
          Alert.alert(
            'Registro recibido',
            'Revisa tu correo para completar el registro.'
          );
        }
      } else {
        // CORRECCIÓN: ahora obtenemos data y error
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (error) throw error;

        if (data.session) {
          setSession(data.session);
          goAfterAuth();
        }
      }
    } catch (error: any) {
      Alert.alert(
        'No fue posible continuar',
        error.message || 'Ocurrió un error inesperado.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Cerrar sesión
  const handleLogout = async () => {
    if (!supabase) return;

    setLoading(true);

    const { error } = await supabase.auth.signOut();

    setLoading(false);

    if (error) {
      Alert.alert('Error', error.message);
      return;
    }

    setPassword('');
    Alert.alert('Sesión cerrada', 'Has cerrado sesión correctamente.');
  };

  // Texto del estado del vehículo
  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'published':
        return 'Publicado';
      case 'paused':
        return 'Pausado';
      case 'sold':
        return 'Vendido';
      case 'draft':
        return 'Borrador';
      default:
        return status;
    }
  };

  // Color del estado del vehículo
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'published':
        return t.green;
      case 'sold':
        return t.muted;
      case 'paused':
        return t.amber;
      default:
        return t.blue;
    }
  };

  const field = {
    backgroundColor: t.white,
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: t.ink,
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
          gap: 16,
          maxWidth: 700,
          width: '100%',
          alignSelf: 'center',
          flexGrow: 1,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {session && (
          <Pressable onPress={() => router.replace('/')}>
            <Text style={{ color: t.blue, fontWeight: '800' }}>
              ‹ Ir al inicio
            </Text>
          </Pressable>
        )}

        <Text
          style={{
            fontSize: 28,
            fontWeight: '900',
            color: t.navy,
          }}
        >
          Mi cuenta
        </Text>

        <View
          style={{
            backgroundColor: t.white,
            borderColor: t.border,
            borderWidth: 1,
            borderRadius: 16,
            padding: 20,
            gap: 15,
          }}
        >
          <Ionicons
            name="person-circle-outline"
            size={54}
            color={t.blue}
          />

          {session ? (
            <>
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: '900',
                  color: t.ink,
                }}
              >
                ¡Bienvenido a tuvehiculoGT!
              </Text>

              <Text style={{ color: t.muted }}>
                Sesión iniciada con:
              </Text>

              <Text style={{ color: t.ink, fontWeight: '800' }}>
                {session.user.email}
              </Text>

              <Pressable
                onPress={handleLogout}
                disabled={loading}
                style={{
                  backgroundColor: t.blue,
                  padding: 15,
                  borderRadius: 12,
                  alignItems: 'center',
                }}
              >
                {loading ? (
                  <ActivityIndicator color={t.white} />
                ) : (
                  <Text style={{ color: t.white, fontWeight: '900' }}>
                    Cerrar sesión
                  </Text>
                )}
              </Pressable>
            </>
          ) : (
            <>
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: '900',
                  color: t.ink,
                }}
              >
                {mode === 'login' ? 'Inicia sesión' : 'Crea tu cuenta'}
              </Text>

              <Text style={{ color: t.muted, lineHeight: 21 }}>
                {mode === 'login'
                  ? 'Accede para comprar, vender e importar vehículos.'
                  : 'Regístrate para comenzar a utilizar tuvehiculoGT.'}
              </Text>

              <Text style={{ color: t.ink, fontWeight: '800' }}>
                Correo electrónico
              </Text>

              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="correo@ejemplo.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={field}
              />

              <Text style={{ color: t.ink, fontWeight: '800' }}>
                Contraseña
              </Text>

              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Mínimo 6 caracteres"
                secureTextEntry
                autoCapitalize="none"
                style={field}
              />

              <Pressable
                onPress={handleAuth}
                disabled={loading}
                style={{
                  backgroundColor: t.blue,
                  padding: 15,
                  borderRadius: 12,
                  alignItems: 'center',
                }}
              >
                {loading ? (
                  <ActivityIndicator color={t.white} />
                ) : (
                  <Text style={{ color: t.white, fontWeight: '900' }}>
                    {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
                  </Text>
                )}
              </Pressable>

              <Pressable
                onPress={() =>
                  setMode(mode === 'login' ? 'register' : 'login')
                }
                style={{ alignItems: 'center', padding: 8 }}
              >
                <Text
                  style={{
                    color: t.blue,
                    fontWeight: '800',
                    textAlign: 'center',
                  }}
                >
                  {mode === 'login'
                    ? '¿No tienes cuenta? Regístrate'
                    : '¿Ya tienes cuenta? Inicia sesión'}
                </Text>
              </Pressable>
            </>
          )}
        </View>

        {session && (
          <View
            style={{
              backgroundColor: t.white,
              borderColor: t.border,
              borderWidth: 1,
              borderRadius: 16,
              padding: 18,
              gap: 14,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  style={{
                    fontSize: 21,
                    fontWeight: '900',
                    color: t.navy,
                  }}
                >
                  Mis vehículos
                </Text>

                <Text style={{ color: t.muted, fontSize: 13 }}>
                  Vehículos registrados con tu cuenta.
                </Text>
              </View>

              <Pressable
                onPress={loadMyVehicles}
                disabled={vehiclesLoading}
                style={{
                  padding: 10,
                  borderRadius: 10,
                  backgroundColor: t.sky,
                }}
              >
                <Ionicons name="refresh" size={22} color={t.blue} />
              </Pressable>
            </View>

            {vehiclesLoading ? (
              <View style={{ alignItems: 'center', padding: 24, gap: 10 }}>
                <ActivityIndicator size="large" color={t.blue} />
                <Text style={{ color: t.muted }}>
                  Cargando tus vehículos...
                </Text>
              </View>
            ) : vehiclesError ? (
              <Text style={{ color: '#B42318' }}>
                {vehiclesError}
              </Text>
            ) : myVehicles.length === 0 ? (
              <View style={{ alignItems: 'center', padding: 20, gap: 8 }}>
                <Ionicons
                  name="car-outline"
                  size={38}
                  color={t.muted}
                />

                <Text style={{ color: t.muted, textAlign: 'center' }}>
                  Todavía no has registrado vehículos.
                </Text>
              </View>
            ) : (
              myVehicles.map(vehicle => (
                <Pressable
                  key={vehicle.id}
                  onPress={() =>
                    router.push({
                      pathname: '/vehiculo/[id]',
                      params: { id: vehicle.id },
                    })
                  }
                  style={{
                    borderWidth: 1,
                    borderColor: t.border,
                    borderRadius: 13,
                    padding: 13,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 12,
                      backgroundColor: t.sky,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons
                      name="car-sport-outline"
                      size={29}
                      color={t.blue}
                    />
                  </View>

                  <View style={{ flex: 1, gap: 4 }}>
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: '900',
                        color: t.ink,
                      }}
                    >
                      {vehicle.brand} {vehicle.model}
                    </Text>

                    <Text style={{ color: t.muted, fontSize: 12 }}>
                      Año {vehicle.vehicle_year}
                    </Text>

                    <Text
                      style={{
                        color: getStatusColor(vehicle.status),
                        fontSize: 12,
                        fontWeight: '800',
                      }}
                    >
                      {getStatusLabel(vehicle.status)}
                    </Text>

                    <Text
                      style={{
                        color: t.blue,
                        fontSize: 15,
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
              ))
            )}

            <Text style={{ color: t.muted, fontSize: 11, lineHeight: 17 }}>
              Aquí puedes consultar el estado de tus vehículos. Las
              publicaciones deben ser aprobadas antes de mostrarse en el
              catálogo público.
            </Text>
          </View>
        )}

        <Text
          style={{
            fontSize: 12,
            color: t.muted,
            lineHeight: 19,
          }}
        >
          tuvehiculoGT · Compra, vende, importa.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

