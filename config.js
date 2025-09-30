// ==============================================================================
// 🔑 CONFIGURACIÓN DE CONEXIÓN A SUPABASE
// ==============================================================================

// URL del Proyecto
const SUPABASE_URL = 'https://sowraoalrlmsmsxxvcxp.supabase.co'; 
// Clave Anónima (Anon Key)
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNvd3Jhb2Fscmxtc21zeHh2Y3hwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkyNTI3MTYsImV4cCI6MjA3NDgyODcxNn0._sIe8zZA81PX9Z1O9ACMoDRsKYGa8jx-9sScovvNCq0'; 

// Inicializa el cliente Supabase
const supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);