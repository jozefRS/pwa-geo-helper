// geo-helper.js — Geolocalizacion consciente y modular
// Envuelve navigator.geolocation.getCurrentPosition() y la consulta
// de permisos en promesas reutilizables, 100% Vanilla JS.
// Sin librerias externas. Toda la asincronia usa new Promise(),
// .then(), .catch() y Promise.all().
// La ubicacion solo se pide despues de que el usuario lo acepta
// en la tarjeta de permiso previo. Si niega el permiso o se agota
// el tiempo (TIMEOUT), se ofrece elegir la zona a mano (Plan B).
(function () {
  var root = typeof self !== 'undefined' ? self : this;

  // Tiempo maximo de espera del GPS en milisegundos.
  var TIEMPO_MAX = 10000;

  // Zonas para elegir a mano cuando no hay GPS (Plan B).
  // Coordenadas aproximadas, solo como referencia de la zona.
  var ZONAS = [
    { nombre: 'UTEZ', latitud: 18.848, longitud: -99.182 },
    { nombre: 'Cuernavaca centro', latitud: 18.924, longitud: -99.235 },
    { nombre: 'Jiutepec', latitud: 18.882, longitud: -99.178 },
    { nombre: 'Emiliano Zapata', latitud: 18.842, longitud: -99.183 },
    { nombre: 'Temixco', latitud: 18.855, longitud: -99.228 }
  ];

  function soportado() {
    return 'geolocation' in navigator;
  }

  // Mensaje legible segun el codigo de error de geolocalizacion:
  // 1 = permiso denegado, 2 = posicion no disponible, 3 = tiempo agotado.
  function mensajeDeError(err) {
    if (err.code === 1) {
      return 'Permiso de ubicacion denegado.';
    }
    if (err.code === 2) {
      return 'Posicion no disponible en este momento.';
    }
    if (err.code === 3) {
      return 'Se agoto el tiempo esperando al GPS.';
    }
    return err.message || 'No se pudo obtener la ubicacion.';
  }

  // Consulta el estado del permiso de ubicacion.
  // Resuelve con 'granted', 'prompt', 'denied' o 'sin-soporte'
  // (cuando el navegador no tiene la API de permisos).
  function consultarPermiso() {
    if (!soportado()) {
      return Promise.resolve('sin-soporte');
    }
    if (!navigator.permissions || !navigator.permissions.query) {
      return Promise.resolve('sin-soporte');
    }
    return navigator.permissions.query({ name: 'geolocation' }).then(function (estado) {
      return estado.state;
    }).catch(function () {
      return 'sin-soporte';
    });
  }

  // Pide la posicion del GPS y devuelve una promesa.
  // Resuelve con { latitud, longitud, precision, origen: 'gps' }.
  // precision es coords.accuracy en metros. Rechaza con un Error
  // que trae el codigo original en err.code (1, 2 o 3).
  function obtenerPosicion(opciones) {
    if (!soportado()) {
      return Promise.reject(new Error('Este navegador no soporta geolocalizacion.'));
    }
    var config = opciones || {};
    return new Promise(function (resolve, reject) {
      navigator.geolocation.getCurrentPosition(function (pos) {
        resolve({
          latitud: pos.coords.latitude,
          longitud: pos.coords.longitude,
          precision: pos.coords.accuracy,
          origen: 'gps'
        });
      }, function (err) {
        var error = new Error(mensajeDeError(err));
        error.code = err.code;
        reject(error);
      }, {
        enableHighAccuracy: true,
        timeout: config.timeout || TIEMPO_MAX,
        maximumAge: 0
      });
    });
  }

  // Busca una zona manual por nombre. Devuelve la zona o null.
  function buscarZona(nombre) {
    var encontrada = null;
    ZONAS.forEach(function (zona) {
      if (zona.nombre === nombre) {
        encontrada = zona;
      }
    });
    return encontrada;
  }

  // Devuelve la ubicacion de una zona elegida a mano.
  // La precision no aplica aqui porque son coordenadas aproximadas.
  function obtenerZonaManual(nombre) {
    var zona = buscarZona(nombre);
    if (!zona) {
      return Promise.reject(new Error('Zona no encontrada: ' + nombre));
    }
    return Promise.resolve({
      latitud: zona.latitud,
      longitud: zona.longitud,
      precision: null,
      origen: 'manual',
      zona: zona.nombre
    });
  }

  // Intenta el GPS y, si el usuario niega el permiso (1) o se agota
  // el tiempo (3), usa la zona manual que se le pase como Plan B.
  // Sin zona manual, rechaza con el error del GPS.
  function obtenerUbicacion(opciones) {
    var config = opciones || {};
    return obtenerPosicion(config).catch(function (err) {
      if ((err.code === 1 || err.code === 3) && config.zonaManual) {
        return obtenerZonaManual(config.zonaManual);
      }
      throw err;
    });
  }

  function listarZonas() {
    return ZONAS.map(function (zona) {
      return zona.nombre;
    });
  }

  // ---- Interfaz de la seccion "Mi ubicacion" (index.html) ----

  var elTarjeta = null;
  var elBtnUbicacion = null;
  var elBtnZonaManual = null;
  var elZonaManual = null;
  var elSelectZona = null;
  var elBtnConfirmarZona = null;
  var elResultado = null;
  var elMensaje = null;

  function mostrarResultado(ubicacion) {
    var textoPrecision = ubicacion.precision === null
      ? 'no disponible (zona manual, coordenadas aproximadas)'
      : 'mas o menos ' + Math.round(ubicacion.precision) + ' m';
    var textoOrigen = ubicacion.origen === 'gps'
      ? 'GPS del dispositivo'
      : 'Zona manual: ' + ubicacion.zona;
    document.getElementById('geo-latitud').textContent = ubicacion.latitud;
    document.getElementById('geo-longitud').textContent = ubicacion.longitud;
    document.getElementById('geo-precision').textContent = textoPrecision;
    document.getElementById('geo-origen').textContent = textoOrigen;
    elResultado.style.display = 'block';
  }

  function mostrarMensaje(texto) {
    elMensaje.textContent = texto;
  }

  function mostrarSelectorManual(mensaje) {
    if (mensaje) {
      mostrarMensaje(mensaje);
    }
    elZonaManual.style.display = 'block';
    elSelectZona.focus();
  }

  // Flujo con permiso previo: primero se revisa el permiso y solo
  // despues se pide la posicion al GPS.
  function pedirUbicacion() {
    mostrarMensaje('Revisando el permiso de ubicacion...');
    elResultado.style.display = 'none';
    return consultarPermiso().then(function (permiso) {
      if (permiso === 'denied') {
        mostrarSelectorManual('El permiso esta denegado en este navegador. Puedes elegir tu zona a mano.');
        return null;
      }
      mostrarMensaje('Obteniendo tu ubicacion...');
      return obtenerPosicion().then(function (ubicacion) {
        mostrarResultado(ubicacion);
        mostrarMensaje('Ubicacion obtenida por GPS.');
        return ubicacion;
      }).catch(function (err) {
        if (err.code === 1 || err.code === 3) {
          mostrarSelectorManual(mensajeDeError(err) + ' Puedes elegir tu zona a mano.');
          return null;
        }
        mostrarMensaje(mensajeDeError(err));
        return null;
      });
    });
  }

  function confirmarZonaManual() {
    var nombre = elSelectZona.value;
    if (!nombre) {
      mostrarMensaje('Elige una zona de la lista.');
      return;
    }
    obtenerZonaManual(nombre).then(function (ubicacion) {
      elResultado.style.display = 'none';
      mostrarResultado(ubicacion);
      mostrarMensaje('Ubicacion manual guardada: ' + nombre + ' (coordenadas aproximadas).');
    }).catch(function (err) {
      mostrarMensaje(err.message);
    });
  }

  function llenarSelectZonas() {
    listarZonas().forEach(function (nombre) {
      var opcion = document.createElement('option');
      opcion.value = nombre;
      opcion.textContent = nombre;
      elSelectZona.appendChild(opcion);
    });
  }

  function iniciar() {
    elTarjeta = document.getElementById('tarjeta-permiso');
    elBtnUbicacion = document.getElementById('btn-ubicacion');
    elBtnZonaManual = document.getElementById('btn-zona-manual');
    elZonaManual = document.getElementById('zona-manual');
    elSelectZona = document.getElementById('select-zona');
    elBtnConfirmarZona = document.getElementById('btn-confirmar-zona');
    elResultado = document.getElementById('resultado-ubicacion');
    elMensaje = document.getElementById('mensaje-ubicacion');
    if (!elTarjeta || !elBtnUbicacion || !elBtnZonaManual) {
      return;
    }
    llenarSelectZonas();
    elBtnUbicacion.addEventListener('click', function () {
      pedirUbicacion();
    });
    elBtnZonaManual.addEventListener('click', function () {
      elResultado.style.display = 'none';
      mostrarSelectorManual('Elige tu zona de la lista. Se usaran coordenadas aproximadas.');
    });
    elBtnConfirmarZona.addEventListener('click', function () {
      confirmarZonaManual();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }

  root.GeoHelper = {
    soportado: soportado,
    consultarPermiso: consultarPermiso,
    obtenerPosicion: obtenerPosicion,
    obtenerZonaManual: obtenerZonaManual,
    obtenerUbicacion: obtenerUbicacion,
    listarZonas: listarZonas
  };
})();
