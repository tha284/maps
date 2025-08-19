import React, { Component } from "react";
import { StyleSheet, View, Text, TouchableOpacity, Image, Alert, ScrollView } from "react-native";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import MarkerClusterGroup from 'react-leaflet-markercluster';

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";

// Importar a logo local
import logo from './assets/logo.png';

// Fix para ícones do Leaflet no React
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Componente para centralizar o mapa
const MapCenterer = ({ center, zoom }) => {
  const map = useMap();
  React.useEffect(() => {
    map.flyTo(center, zoom);
  }, [center, zoom, map]);
  return null;
};

// Criar ícone personalizado para as fotos
const createCustomIcon = (imageUrl) => {
  return L.divIcon({
    className: 'custom-marker',
    html: `<div class="photo-marker-container">
      <img src="${imageUrl}">
    </div>`,
    iconSize: [50, 50],
    iconAnchor: [25, 25],
  });
};

// Função para criar ícones de cluster com a imagem
const createClusterCustomIcon = function (cluster) {
  const childMarkers = cluster.getAllChildMarkers();
  const firstPhotoUrl = childMarkers[0].options.icon.options.html.match(/src="([^"]+)"/)[1];
  const count = cluster.getChildCount();
  
  return L.divIcon({
    className: 'custom-cluster-marker',
    html: `
      <div class="photo-cluster-container">
        <img src="${firstPhotoUrl}" class="cluster-image" />
        <div class="cluster-count">${count}</div>
      </div>
    `,
    iconSize: [60, 60],
    iconAnchor: [30, 30]
  });
};

// Ícone para a posição atual
const currentLocationIcon = L.divIcon({
  className: 'current-location-marker',
  html: `<div style="
    width: 24px; 
    height: 24px; 
    border-radius: 50%; 
    background-color: #6768ab;
    border: 3px solid white;
    box-shadow: 0 2px 6px rgba(0,0,0,0.3);
    animation: pulse 2s infinite;
  "></div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

class App extends Component {
  constructor(props) {
    super(props);
    this.state = {
      showWelcome: true,
      photos: [],
      filteredPhotos: [],
      file: null,
      filePreview: null,
      position: null,
      loading: false,
      currentPosition: [-22.7347, -45.1174],
      isMobile: window.innerWidth <= 768,
      mapCenter: [-22.7347, -45.1174],
      mapZoom: 13,
      screen: 'map',
      selectedPhoto: null,
    };
    this.mapRef = React.createRef();
  }

  checkIsMobile = () => {
    this.setState({ isMobile: window.innerWidth <= 768 });
  };

  componentDidMount() {
    this.getCurrentLocation();
    this.fetchPhotos();
    this.checkIsMobile();
    window.addEventListener('resize', this.checkIsMobile);
  }

  componentWillUnmount() {
    window.removeEventListener('resize', this.checkIsMobile);
  }

  getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          this.setState({
            currentPosition: [latitude, longitude],
            position: { latitude, longitude },
            mapCenter: [latitude, longitude],
            mapZoom: 15
          });
        },
        (error) => {
          console.error("Erro ao obter localização:", error);
          Alert.alert("Erro", "Não foi possível obter sua localização.");
        }
      );
    }
  };

  fetchPhotos = async () => {
    try {
      this.setState({ loading: true });
      const response = await fetch("https://api-mural.onrender.com/photos");
      
      if (!response.ok) {
        throw new Error(`Erro HTTP: ${response.status}`);
      }
      
      const data = await response.json();
      
      const formatted = data.map((item) => ({
        id: item.id || item.ID,
        lat: parseFloat(item.latitude || item.LATITUDE),
        lon: parseFloat(item.longitude || item.LONGITUDE),
        url: item.image_url || item.IMAGE_URL || item.file_path,
        created_at: item.created_at || item.CREATED_AT,
        description: item.description || "",
      }));
      
      this.setState({
        photos: formatted,
        filteredPhotos: formatted,
        loading: false
      });
    } catch (err) {
      console.error("Erro ao buscar fotos:", err);
      this.setState({ loading: false });
      Alert.alert("Erro", "Não foi possível carregar as fotos.");
    }
  };

  openCamera = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.capture = "camera";
    input.onchange = (e) => {
      if (e.target.files && e.target.files[0]) {
        const file = e.target.files[0];
        const filePreview = URL.createObjectURL(file);
        this.setState({ file, filePreview, screen: 'addPhoto' });
      }
    };
    input.click();
  };

  uploadPhoto = async () => {
    const { file, position } = this.state;
    
    if (!file) {
      Alert.alert("Atenção", "Nenhuma foto foi selecionada.");
      return;
    }
    
    if (!position) {
      Alert.alert("Atenção", "Localização não disponível.");
      return;
    }

    try {
      this.setState({ loading: true });
      
      const formData = new FormData();
      formData.append("image", file);
      formData.append("latitude", position.latitude.toString());
      formData.append("longitude", position.longitude.toString());

      const response = await fetch("https://api-mural.onrender.com/photo", {
        method: "POST",
        body: formData,
      });

      if (response.ok) {
        Alert.alert("Sucesso", "Imagem enviada com sucesso!");
        this.setState({ file: null, filePreview: null, screen: 'map' });
        this.fetchPhotos();
      } else {
        const errorText = await response.text();
        console.error("Erro no upload:", response.status, response.statusText, errorText);
        Alert.alert(
          "Erro no envio",
          `Houve uma falha ao enviar a foto. Código: ${response.status}\n${errorText}`
        );
      }
    } catch (error) {
      console.error("Erro no upload:", error);
      Alert.alert("Erro de conexão", "Não foi possível se conectar com o servidor.");
    } finally {
      this.setState({ loading: false });
    }
  };

  goToPhotoLocation = (lat, lon) => {
    this.setState({
      mapCenter: [lat, lon],
      mapZoom: 18,
      screen: 'map'
    });
  };

  handleMarkerClick = (photo) => {
    this.setState({ selectedPhoto: photo });
  };

  closePhotoPopup = () => {
    this.setState({ selectedPhoto: null });
  };

  renderWelcome() {
    return (
      <View style={styles.welcomeContainer}>
        <Image
          source={logo}
          style={styles.logo}
        />
        <Text style={styles.title}>Bem-vindo(a) ao Mural Fotográfico!</Text>
        <Text style={styles.description}>
          Compartilhe seu mundo em tempo real.{"\n\n"}
          Tire uma foto, e ela será publicada no mapa exatamente onde você está.{"\n\n"}
          Explore o mapa para ver as fotos que outras pessoas postaram ao seu redor!
        </Text>
        <TouchableOpacity
          style={styles.startButton}
          onPress={() => this.setState({ screen: 'map', showWelcome: false })}
        >
          <Text style={styles.startButtonText}>Explorar Mapa</Text>
        </TouchableOpacity>
      </View>
    );
  }

  renderMap() {
    const { filteredPhotos, currentPosition, loading, mapCenter, mapZoom, selectedPhoto } = this.state;

    return (
      <View style={styles.mapContainer}>
        <View style={styles.header}>
          <Image
            source={logo}
            style={styles.headerLogo}
          />
        </View>

        <div style={styles.leafletContainer}>
          <MapContainer
            center={mapCenter}
            zoom={mapZoom}
            style={{ height: "100%", width: "100%" }}
            ref={this.mapRef}
          >
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />
            
            <MapCenterer center={mapCenter} zoom={mapZoom} />

            <Marker position={currentPosition} icon={currentLocationIcon}>
              <Popup>
                <View style={styles.popupContent}>
                  <Text style={styles.popupTitle}>Sua localização atual</Text>
                  <Text style={styles.popupCoords}>
                    {currentPosition[0].toFixed(6)}, {currentPosition[1].toFixed(6)}
                  </Text>
                </View>
              </Popup>
            </Marker>

            <MarkerClusterGroup
              iconCreateFunction={createClusterCustomIcon}
            >
              {filteredPhotos.map((p) => (
                <Marker
                  key={p.id}
                  position={[p.lat, p.lon]}
                  icon={createCustomIcon(p.url)}
                  eventHandlers={{
                    click: () => this.handleMarkerClick(p),
                  }}
                />
              ))}
            </MarkerClusterGroup>
          </MapContainer>
        </div>
        
        {loading && (
          <View style={styles.loadingOverlay}>
            <Text style={styles.loadingText}>Carregando...</Text>
          </View>
        )}

        {/* Modal de foto customizado */}
        {selectedPhoto && (
          <View style={styles.customPopupOverlay}>
            <View style={styles.customPopupContainer}>
              <TouchableOpacity onPress={this.closePhotoPopup} style={styles.closeButton}>
                <Text style={styles.closeButtonText}>X</Text>
              </TouchableOpacity>
              <Image
                source={{ uri: selectedPhoto.url }}
                style={styles.customPopupImage}
                onError={(e) => console.log("Erro ao carregar imagem:", selectedPhoto.url)}
              />
              <Text style={styles.customPopupText}>
                Postado em: {new Date(selectedPhoto.created_at).toLocaleString('pt-BR')}
              </Text>
            </View>
          </View>
        )}

        {/* Botão para centralizar na localização atual */}
        <TouchableOpacity style={styles.locateButton} onPress={() => this.setState({ mapCenter: this.state.currentPosition, mapZoom: 15 })}>
          <svg viewBox="0 0 24 24" fill="#6768ab" width="24" height="24">
            <path d="M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3c-.46-4.17-3.77-7.48-7.94-7.94V1h-2v2.06c-4.17.46-7.48 3.77-7.94 7.94H1v2h2.06c.46 4.17 3.77 7.48 7.94 7.94V23h2v-2.06c4.17-.46 7.48-3.77 7.94-7.94H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"/>
          </svg>
        </TouchableOpacity>

        <TouchableOpacity style={styles.cameraButton} onPress={this.openCamera}>
          <svg 
            width="24" 
            height="24" 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke="white" 
            strokeWidth="2"
          >
            <rect x="2" y="5" width="20" height="15" rx="3" stroke="white" strokeWidth="2" fill="none"/>
            <circle cx="12" cy="12" r="4" stroke="white" strokeWidth="2" fill="none"/>
            <circle cx="18" cy="8" r="1" fill="white"/>
          </svg>
        </TouchableOpacity>

        <TouchableOpacity style={styles.photoCounter} onPress={() => this.setState({ screen: 'photoList' })}>
          <Text style={styles.counterText}>
            {filteredPhotos.length} {filteredPhotos.length === 1 ? 'foto' : 'fotos'} encontradas
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  renderAddPhoto() {
    const { filePreview, loading } = this.state;
    return (
      <View style={styles.addPhotoContainer}>
        <Text style={styles.addPhotoTitle}>Pré-visualização da Foto</Text>
        {filePreview && (
          <Image source={{ uri: filePreview }} style={styles.addPhotoImage} />
        )}
        <Text style={styles.addPhotoText}>Esta foto será postada na sua localização atual. Deseja continuar?</Text>
        <View style={styles.addPhotoButtons}>
          <TouchableOpacity
            style={[styles.addPhotoButton, { backgroundColor: '#FF6347' }]}
            onPress={() => this.setState({ file: null, filePreview: null, screen: 'map' })}
          >
            <Text style={styles.addPhotoButtonText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.addPhotoButton}
            onPress={this.uploadPhoto}
            disabled={loading}
          >
            <Text style={styles.addPhotoButtonText}>
              {loading ? 'Enviando...' : 'Postar no Mapa'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  renderPhotoList() {
    const { filteredPhotos } = this.state;
    return (
      <View style={styles.listContainer}>
        <View style={styles.listHeader}>
          <TouchableOpacity onPress={() => this.setState({ screen: 'map' })}>
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
          </TouchableOpacity>
          <Text style={styles.listTitle}>Fotos Encontradas</Text>
        </View>
        <ScrollView style={styles.listScrollView}>
          {filteredPhotos.length > 0 ? (
            filteredPhotos.map((photo, index) => (
              <View key={photo.id} style={styles.listItem}>
                <Image source={{ uri: photo.url }} style={styles.listImage} />
                <View style={styles.listTextContainer}>
                  <Text style={styles.listDescription}>Foto #{index + 1}</Text>
                  <Text style={styles.listDate}>
                    Postado em: {new Date(photo.created_at).toLocaleString()}
                  </Text>
                  <Text style={styles.listCoords}>
                    {photo.lat.toFixed(4)}, {photo.lon.toFixed(4)}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.listItemButton}
                  onPress={() => this.goToPhotoLocation(photo.lat, photo.lon)}
                >
                  <Text style={styles.listItemButtonText}>Ver no Mapa</Text>
                </TouchableOpacity>
              </View>
            ))
          ) : (
            <Text style={styles.noPhotosText}>Nenhuma foto encontrada.</Text>
          )}
        </ScrollView>
      </View>
    );
  }

  render() {
    const { showWelcome, screen } = this.state;
    if (showWelcome) {
      return this.renderWelcome();
    } else if (screen === 'map') {
      return this.renderMap();
    } else if (screen === 'addPhoto') {
      return this.renderAddPhoto();
    } else if (screen === 'photoList') {
      return this.renderPhotoList();
    }
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  welcomeContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#f6f5f2",
  },
  logo: { width: 180, height: 60, marginBottom: 30, resizeMode: 'contain' },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 20, color: "#6768ab", textAlign: "center" },
  description: { fontSize: 16, textAlign: "center", lineHeight: 24, color: "#444", marginBottom: 40, paddingHorizontal: 10 },
  startButton: { backgroundColor: "#6768ab", paddingVertical: 15, paddingHorizontal: 40, borderRadius: 30, elevation: 3 },
  startButtonText: { color: "#fff", fontSize: 18, fontWeight: "bold" },
  mapContainer: { flex: 1, position: 'relative' },
  leafletContainer: { flex: 1, width: "100%", height: "100%" },
  header: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    padding: 12,
    backgroundColor: "rgba(103, 104, 171, 0.3)", // Fundo do header com 30% de opacidade
    paddingHorizontal: 15,
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    backdropFilter: "blur(10px)",
    WebkitBackdropFilter: "blur(10px)",
  },
  headerLogo: { width: 150, height: 50, resizeMode: 'contain' }, // Logo maior
  popupContent: { alignItems: "center", padding: 10, minWidth: 180 },
  popupTitle: { fontSize: 14, fontWeight: 'bold', color: "#333", marginBottom: 5 },
  photoPopup: { alignItems: "center", padding: 10, minWidth: 180 },
  popupImage: { maxWidth: 300, maxHeight: 250, display: 'block', width: '100%', height: 'auto', borderRadius: 0, marginBottom: 5 },
  popupText: { fontSize: 14, color: "#6768ab", marginTop: 5, marginBottom: 0 },
  cameraButton: {
    position: "absolute",
    bottom: 25,
    right: 25,
    backgroundColor: "#6768ab",
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    zIndex: 1000,
  },
  locateButton: {
    position: 'absolute',
    top: 130, 
    right: 25,
    zIndex: 1000,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 50,
    padding: 10,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  photoCounter: {
    position: "absolute",
    bottom: 25,
    left: 25,
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    padding: 10,
    borderRadius: 20,
    elevation: 3,
    zIndex: 1000,
  },
  counterText: { fontSize: 14, color: "#6768ab", fontWeight: '500' },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 2000,
  },
  loadingText: { color: "white", fontSize: 18, fontWeight: "bold" },
  addPhotoContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f6f5f2', padding: 20 },
  addPhotoTitle: { fontSize: 24, fontWeight: 'bold', color: '#6768ab', marginBottom: 20 },
  addPhotoImage: { width: '80%', height: 'auto', aspectRatio: 1, resizeMode: 'contain', borderRadius: 10, marginBottom: 20, borderWidth: 3, borderColor: '#fff', elevation: 5 },
  addPhotoText: { fontSize: 16, textAlign: 'center', marginBottom: 20, color: '#444' },
  addPhotoButtons: { flexDirection: 'row', justifyContent: 'space-around', width: '100%', maxWidth: 400 },
  addPhotoButton: { backgroundColor: '#6768ab', paddingVertical: 15, paddingHorizontal: 30, borderRadius: 30, elevation: 3, flex: 1, marginHorizontal: 5 },
  addPhotoButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold', textAlign: 'center' },
  listContainer: { flex: 1, backgroundColor: '#f6f5f2' },
  listHeader: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#6768ab', borderBottomWidth: 1, borderBottomColor: '#ddd' },
  listTitle: { fontSize: 20, fontWeight: 'bold', color: 'white', marginLeft: 16 },
  listScrollView: { flex: 1, padding: 10 },
  listItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderRadius: 8, padding: 10, marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2 },
  listImage: { width: 80, height: 80, borderRadius: 4, marginRight: 10, borderWidth: 1, borderColor: '#ccc' },
  listTextContainer: { flex: 1 },
  listDescription: { fontSize: 16, fontWeight: 'bold', color: '#6768ab' },
  listDate: { fontSize: 12, color: '#555' },
  listCoords: { fontSize: 12, color: '#888' },
  listItemButton: { backgroundColor: '#6768ab', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 20 },
  listItemButtonText: { color: 'white', fontSize: 12 },
  noPhotosText: { textAlign: 'center', marginTop: 50, fontSize: 16, color: '#555' },
  customPopupOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3000,
    padding: 20,
  },
  customPopupContainer: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 15,
    alignItems: 'center',
    position: 'relative',
    width: '100%',
    maxWidth: 400,
  },
  customPopupImage: {
    width: '100%',
    height: 'auto',
    aspectRatio: 1,
    borderRadius: 8,
  },
  customPopupText: {
    marginTop: 10,
    fontSize: 14,
    color: '#6768ab',
  },
  closeButton: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    borderRadius: 20,
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3001,
  },
  closeButtonText: {
    fontWeight: 'bold',
    color: '#6768ab',
    fontSize: 16,
  },
});

const additionalStyles = `
  .custom-marker, .current-location-marker {
    background: transparent !important;
    border: none !important;
  }
  .photo-marker-container {
    width: 50px;
    height: 50px;
    border-radius: 50%;
    overflow: hidden;
    border: 2px solid #6768ab;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .photo-marker-container img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .custom-cluster-marker {
    background: transparent !important;
    border: none !important;
  }
  .photo-cluster-container {
    width: 60px;
    height: 60px;
    border-radius: 50%;
    overflow: hidden;
    position: relative;
    border: 3px solid #6768ab;
  }
  .photo-cluster-container .cluster-image {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .photo-cluster-container .cluster-count {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background-color: rgba(0, 0, 0, 0.6);
    color: white;
    font-size: 16px;
    font-weight: bold;
    border-radius: 50%;
    width: 30px;
    height: 30px;
    display: flex;
    justify-content: center;
    align-items: center;
  }

  @keyframes pulse {
    0% { transform: scale(1); }
    50% { transform: scale(1.1); }
    100% { transform: scale(1); }
  }
  .leaflet-control-zoom {
    margin-top: 50px !important;
  }
  .leaflet-control-zoom a.leaflet-control-zoom-in,
  .leaflet-control-zoom a.leaflet-control-zoom-out {
    color: #6768ab !important;
  }
  @media (max-width: 768px) {
    .leaflet-container {
      font-size: 12px;
    }
    .leaflet-popup-content {
      margin: 10px !important;
      font-size: 12px;
    }
    .header {
      padding: 10px !important;
      flex-direction: column;
      gap: 10px;
    }
    .headerLogo {
      width: 120px !important;
      height: 40px !important;
    }
    .photoCounter {
        bottom: 25px !important;
        left: 15px !important;
    }
    .cameraButton {
        bottom: 25px !important;
        right: 15px !important;
    }
  }
  @media (max-width: 480px) {
    .leaflet-container {
      font-size: 11px;
    }
    .custom-marker div {
      width: 40px !important;
      height: 40px !important;
    }
    .photoCounter {
      bottom: 25px !important;
      left: 15px !important;
    }
  }
`;

const styleSheet = document.createElement('style');
styleSheet.innerText = additionalStyles;
document.head.appendChild(styleSheet);

export default App;