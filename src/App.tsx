import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { LayoutApp } from '@/components/layout/LayoutApp'
import { LayoutOperador } from '@/components/layout/LayoutOperador'
import { RequiereWhatsapp } from '@/components/RequiereWhatsapp'
import { AgenteIa } from '@/paginas/AgenteIa'
import { Asesores } from '@/paginas/Asesores'
import { Inicio } from '@/paginas/Inicio'
import { Login } from '@/paginas/Login'
import { LoginDueño } from '@/paginas/acceso/LoginDueño'
import { Equipo } from '@/paginas/Equipo'
import { Productos } from '@/paginas/Productos'
import { Chats } from '@/paginas/chat/Chats'
import { Supervision } from '@/paginas/chat/Supervision'
import { ConexionWhatsapp } from '@/paginas/integraciones/ConexionWhatsapp'
import { CostosWhatsapp } from '@/paginas/integraciones/CostosWhatsapp'
import { AppAsesor } from '@/paginas/integraciones/AppAsesor'
import { Integraciones } from '@/paginas/integraciones/Integraciones'
import { MiCatalogo } from '@/paginas/integraciones/MiCatalogo'
import { CatalogoPublico } from '@/paginas/catalogo/CatalogoPublico'
import { ConstructorCatalogo } from '@/paginas/catalogo/ConstructorCatalogo'
import { ListaNegra } from '@/paginas/Modulos'
import { Plantillas } from '@/paginas/plantillas/PlantillasRapidas'
import { EditorFlujo } from '@/paginas/automatizacion/EditorFlujo'
import { Flujos } from '@/paginas/automatizacion/Flujos'
import { RegistrosFlujo } from '@/paginas/automatizacion/RegistrosFlujo'
import { Clientes } from '@/paginas/clientes/Clientes'
import { ImportarClientes } from '@/paginas/clientes/ImportarClientes'
import { DetalleEnvio } from '@/paginas/envios/DetalleEnvio'
import { Envios } from '@/paginas/envios/Envios'
import { NuevoEnvio } from '@/paginas/envios/NuevoEnvio'
import { Citas } from '@/paginas/citas/Citas'
import { NuevoRecordatorio } from '@/paginas/recordatorios/NuevoRecordatorio'
import { Recordatorios } from '@/paginas/recordatorios/Recordatorios'
import { EmpresasOperador } from '@/paginas/operador/EmpresasOperador'
import { EntrarComo } from '@/paginas/operador/EntrarComo'
import { InicioOperador } from '@/paginas/operador/InicioOperador'
import { PagosOperador } from '@/paginas/operador/PagosOperador'
import { TutorialesOperador } from '@/paginas/operador/TutorialesOperador'
import { PlanesOperador } from '@/paginas/operador/PlanesOperador'
import { Cuenta } from '@/paginas/Cuenta'
import { Perfil } from '@/paginas/Perfil'
import { Tutoriales } from '@/paginas/Tutoriales'
import { Registro } from '@/paginas/Registro'
import { leerSesion, rutaTrasEntrar } from '@/sesion'

function DestinoDesconocido() {
  const sesion = leerSesion()
  return <Navigate to={sesion ? rutaTrasEntrar(sesion.usuario) : '/'} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/acceso" element={<LoginDueño />} />
        <Route path="/registro" element={<Registro />} />
        <Route path="/entrar-como" element={<EntrarComo />} />
        <Route path="/c/:slug/p/:id" element={<CatalogoPublico />} />
        <Route path="/c/:slug" element={<CatalogoPublico />} />
        <Route element={<LayoutOperador />}>
          <Route path="/operador" element={<InicioOperador />} />
          <Route path="/operador/empresas" element={<EmpresasOperador />} />
          <Route path="/operador/planes" element={<PlanesOperador />} />
          <Route path="/operador/pagos" element={<PagosOperador />} />
          <Route path="/operador/tutoriales" element={<TutorialesOperador />} />
        </Route>
        <Route element={<LayoutApp />}>
          <Route path="/inicio" element={<Navigate to="/chats" replace />} />
          <Route path="/panel" element={<Inicio />} />
          <Route path="/perfil" element={<Perfil />} />
          <Route path="/tutoriales" element={<Tutoriales />} />
          <Route path="/cuenta" element={<Cuenta />} />
          <Route path="/dashboard" element={<Navigate to="/panel" replace />} />
          <Route element={<RequiereWhatsapp />}>
            <Route path="/chats" element={<Chats />} />
            <Route path="/supervision" element={<Supervision />} />
            <Route path="/conversaciones/chat/mis_clientes" element={<Clientes propios />} />
            <Route path="/conversaciones/chat/mis_plantillas" element={<Plantillas />} />
            <Route path="/plantillas" element={<Plantillas />} />
            <Route path="/asesores" element={<Asesores />} />
            <Route path="/automatizacion" element={<Flujos />} />
            <Route path="/automatizacion/registros" element={<RegistrosFlujo />} />
            <Route path="/automatizacion/:id" element={<EditorFlujo />} />
            <Route path="/envios" element={<Envios />} />
            <Route path="/envios/nuevo" element={<NuevoEnvio />} />
            <Route path="/envios/:id" element={<DetalleEnvio />} />
            <Route path="/recordatorios" element={<Recordatorios />} />
            <Route path="/recordatorios/nuevo" element={<NuevoRecordatorio />} />
            <Route path="/citas" element={<Citas />} />
          </Route>
          <Route path="/conversaciones/chat" element={<Navigate to="/chats" replace />} />
          <Route path="/conversaciones/chat/mis_conversaciones" element={<Navigate to="/chats" replace />} />
          <Route path="/conversaciones/configuracion" element={<Navigate to="/integraciones/whatsapp" replace />} />
          <Route path="/whatsapp" element={<Navigate to="/integraciones/whatsapp" replace />} />
          <Route path="/integraciones" element={<Integraciones />} />
          <Route path="/integraciones/whatsapp" element={<ConexionWhatsapp />} />
          <Route path="/integraciones/app-asesor" element={<AppAsesor />} />
          <Route path="/integraciones/costos" element={<CostosWhatsapp />} />
          <Route path="/catalogo" element={<MiCatalogo />} />
          <Route path="/catalogo/lab" element={<ConstructorCatalogo />} />
          <Route path="/catalogo/constructor" element={<Navigate to="/catalogo/lab" replace />} />
          <Route path="/integraciones/catalogo" element={<Navigate to="/catalogo" replace />} />
          <Route path="/clientes" element={<Clientes />} />
          <Route path="/clientes/importar" element={<ImportarClientes />} />
          <Route path="/leads" element={<Navigate to="/clientes" replace />} />
          <Route path="/leads/clientes" element={<Navigate to="/clientes" replace />} />
          <Route path="/leads/lista-negra" element={<Navigate to="/lista-negra" replace />} />
          <Route path="/lista-negra" element={<ListaNegra />} />
          <Route path="/equipo" element={<Equipo />} />
          <Route path="/productos" element={<Productos />} />
          <Route path="/agente-ia" element={<AgenteIa />} />
        </Route>
        <Route path="*" element={<DestinoDesconocido />} />
      </Routes>
    </BrowserRouter>
  )
}
