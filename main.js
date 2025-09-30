// ==============================================================================
// 0. CONFIGURACIÓN DE SEGURIDAD
// ==============================================================================
// Las credenciales se mantienen solo como referencia interna si el usuario las necesita
const AUTH_USER = 'hornero';
const AUTH_PASS = '234550';


// ==============================================================================
// 1. CONTROL DE ACCESO (LOGIN) - ELIMINADO PARA ACCESO DIRECTO
// ==============================================================================
/*
function checkLogin() {
    const user = document.getElementById('user-input').value.trim();
    const pass = document.getElementById('pass-input').value.trim();
    const msgEl = document.getElementById('login-msg');

    if (user === AUTH_USER && pass === AUTH_PASS) {
        document.getElementById('login-screen').style.display = 'none';
        document.getElementById('main-app').style.display = 'block';
        inicializarApp();
    } else {
        msgEl.textContent = '❌ Credenciales inválidas.';
    }
}
*/

// ==============================================================================
// 2. UTILIDADES Y FUNCIONES AUXILIARES
// ==============================================================================

// Función auxiliar para obtener la semana y el año (ej: 40/2025)
const getWeekYear = (date) => {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${weekNo}/${d.getUTCFullYear()}`;
};

// Función para generar el ID Interno ÚNICO
const generarID = (tipo, loteProveedor, sufijo = '') => {
    const now = new Date();
    const dateStr = now.toISOString().slice(2, 10).replace(/-/g, '');
    const randomSeq = Math.random().toString(36).substring(2, 6).toUpperCase();
    
    // Formato: TIPO-FECHA-LOTEPROVEEDOR-SUFIJO-RANDOM
    let id = `${tipo}-${dateStr}-${loteProveedor}`;
    if (sufijo) {
        id += `-${sufijo}`;
    }
    id += `-${randomSeq}`;
    return id;
};

// ==============================================================================
// 3. FUNCIÓN DE INICIALIZACIÓN Y CARGA DE DROPDOWNS
// ==============================================================================

async function carregarLotesBaseDropdown() {
    const { data, error } = await supabase
        .from('lotes_base')
        .select('id_interno, produto, quantidade_atual')
        .gt('quantidade_atual', 0) 
        .order('id_interno', { ascending: false });

    const select = document.getElementById('idBaseFraccionar');
    select.innerHTML = '<option value="">-- Seleccione un Lote Base --</option>';

    if (error) {
        console.error('Error al cargar lotes base:', error);
        return;
    }

    data.forEach(lote => {
        const option = document.createElement('option');
        option.value = lote.id_interno;
        option.textContent = `${lote.id_interno} (${lote.produto}, Stock: ${lote.quantidade_atual.toFixed(2)} L)`;
        select.appendChild(option);
    });
}

async function carregarFracionadosDropdown() {
    const { data, error } = await supabase
        .from('lotes_fracionados')
        .select('id_interno, produto, unidade, quantidade_atual')
        .gt('quantidade_atual', 0)
        .order('id_interno', { ascending: false });

    const select = document.getElementById('idFraccionadoVenta');
    select.innerHTML = '<option value="">-- Seleccione un Producto Fraccionado --</option>';

    if (error) {
        console.error('Error al cargar fraccionados:', error);
        return;
    }

    data.forEach(lote => {
        const option = document.createElement('option');
        option.value = lote.id_interno;
        option.textContent = `${lote.id_interno} (${lote.produto} - ${lote.unidade}, Stock: ${lote.quantidade_atual} Unid)`;
        select.appendChild(option);
    });
}

async function inicializarApp() {
    // Inicia la carga de datos
    await carregarLotesBaseDropdown();
    await carregarFracionadosDropdown();
    await mostrarReporte();
}

// ==============================================================================
// 4. ELIMINACIÓN DE LOTES (CON AUDITORÍA OBLIGATORIA)
// ==============================================================================

/**
 * Elimina un lote y registra la observación de auditoría de manera obligatoria.
 * @param {string} idInterno - ID del lote a eliminar.
 * @param {string} tabla - Tabla de Supabase (lotes_base o lotes_fracionados).
 */
async function eliminarLote(idInterno, tabla) {
    const obs = prompt(`Confirme la eliminación del lote ${idInterno} (${tabla}).\n\nOBSERVACIÓN OBLIGATORIA (Motivo de eliminación):`);

    if (!obs || obs.trim() === '') {
        alert('❌ Operación cancelada. La observación (motivo de eliminación) es OBLIGATORIA.');
        return;
    }

    // 1. Registrar la acción para auditoría (Simulado - Usa la consola o la su tabla log_eliminaciones si la creó)
    const logEntry = {
        id_lote: idInterno,
        tabla_afectada: tabla,
        motivo: obs,
        usuario: AUTH_USER, // Usuario autenticado
        fecha: new Date().toISOString()
    };
    
    console.warn("AUDITORÍA DE ELIMINACIÓN (Para log_eliminaciones):", logEntry);
    
    // 2. Ejecutar la eliminación
    const { error: deleteError } = await supabase
        .from(tabla)
        .delete()
        .eq('id_interno', idInterno);

    if (deleteError) {
        alert(`❌ Error al eliminar el lote ${idInterno}: ${deleteError.message}.`);
        console.error(deleteError);
        return;
    }

    alert(`✅ Lote ${idInterno} eliminado correctamente. Motivo registrado: ${obs}`);
    // Recargar la interfaz después de la eliminación
    mostrarReporte();
    carregarLotesBaseDropdown();
    carregarFracionadosDropdown();
}

// ==============================================================================
// 5. REGISTRO DE DATOS (Entrada, Fraccionamiento, Venta)
// ==============================================================================

async function iniciarRegistroLote() {
    const prod = document.getElementById('prodEntrada').value.trim();
    const cant = parseFloat(document.getElementById('cantEntrada').value);
    const loteProv = document.getElementById('loteProveedor').value.trim();
    const msgEl = document.getElementById('msgEntrada');

    if (!prod || !cant || !loteProv || cant <= 0) {
        msgEl.textContent = '⚠️ Todos los campos son obligatorios y la cantidad debe ser positiva.';
        return;
    }
    
    const tipo = prompt("¿El lote es para fraccionamiento (Base) o ya está fraccionado (Unidad)?\n\n1: Lote BASE (Litros/Kilos)\n2: Lote YA FRACCIONADO (Unidades)");

    if (tipo === '1') {
        registrarLoteBase(prod, cant, loteProv, msgEl);
    } else if (tipo === '2') {
        const unidad = prompt("¿Cuál es la unidad del producto (Ej: 1 L, 500 ml, Botella)?");
        if (unidad) {
            registrarLoteFraccionadoDirecto(prod, cant, loteProv, unidad, msgEl);
        } else {
            msgEl.textContent = '⚠️ La unidad del producto fraccionado es obligatoria. Registro cancelado.';
        }
    } else {
        msgEl.textContent = '❌ Registro cancelado. Elija 1 o 2.';
    }
}

async function registrarLoteBase(prod, cant, loteProv, msgEl) {
    const idInterno = generarID('E', loteProv);
    const semanaAnio = getWeekYear(new Date());

    const { error } = await supabase
        .from('lotes_base')
        .insert({
            id_interno: idInterno,
            produto: prod,
            quantidade_inicial: cant,
            quantidade_atual: cant,
            lote_fornecedor: loteProv,
            semana_ano_producao: semanaAnio
        });

    if (error) {
        msgEl.textContent = `❌ Error al registrar lote base: ${error.message}. Verifique RLS.`;
        console.error(error);
        return;
    }
    
    msgEl.textContent = `✅ Lote Base (para fraccionamiento) registrado con ID: ${idInterno}`;
    mostrarReporte();
    carregarLotesBaseDropdown();
}

async function registrarLoteFraccionadoDirecto(prod, cant, loteProv, unidad, msgEl) {
    const idInterno = generarID('FD', loteProv, unidad.replace(/\s/g, ''));
    
    const { error } = await supabase
        .from('lotes_fracionados')
        .insert({
            id_interno: idInterno,
            id_lote_base: 'N/A', 
            produto: prod,
            unidade: unidad,
            quantidade_inicial: cant,
            quantidade_atual: cant,
            lote_fornecedor_original: loteProv 
        });

    if (error) {
        msgEl.textContent = `❌ Error al registrar lote fraccionado directo: ${error.message}. Verifique RLS.`;
        console.error(error);
        return;
    }
    
    msgEl.textContent = `✅ Lote Fraccionado (directo) registrado con ID: ${idInterno}`;
    mostrarReporte();
    carregarFracionadosDropdown();
}

async function registrarFraccionamento() {
    const idBase = document.getElementById('idBaseFraccionar').value;
    const cant1L = parseInt(document.getElementById('cantFraccionar1').value) || 0;
    const cant500ml = parseInt(document.getElementById('cantFraccionar500').value) || 0;
    const cant130ml = parseInt(document.getElementById('cantFraccionar130').value) || 0;
    const msgEl = document.getElementById('msgFraccionamento');

    if (!idBase || (cant1L + cant500ml + cant130ml) === 0) {
        msgEl.textContent = '⚠️ Seleccione un ID Base y la cantidad de botellas.';
        return;
    }

    const litrosConsumidos = (cant1L * 1) + (cant500ml * 0.5) + (cant130ml * 0.13);

    const { data: loteBaseData, error: loteBaseError } = await supabase
        .from('lotes_base')
        .select('id, produto, quantidade_atual, lote_fornecedor')
        .eq('id_interno', idBase)
        .single();

    if (loteBaseError || !loteBaseData) {
        msgEl.textContent = '❌ Error: Lote Base no encontrado o error de BD.';
        return;
    }

    if (loteBaseData.quantidade_atual < litrosConsumidos) {
        msgEl.textContent = `❌ Stock Insuficiente: Solo ${loteBaseData.quantidade_atual.toFixed(2)} L. Necesita ${litrosConsumidos.toFixed(2)} L.`;
        return;
    }

    const novoStockBase = loteBaseData.quantidade_atual - litrosConsumidos;
    const { error: updateError } = await supabase
        .from('lotes_base')
        .update({ quantidade_atual: novoStockBase })
        .eq('id_interno', idBase);
    
    if (updateError) {
        msgEl.textContent = `❌ Error al actualizar stock base: ${updateError.message}`;
        return;
    }

    const loteProv = loteBaseData.lote_fornecedor;
    const inserts = [];

    if (cant1L > 0) inserts.push({ id_interno: generarID('F', loteProv, '1L'), id_lote_base: idBase, produto: loteBaseData.produto, unidade: '1 L', quantidade_inicial: cant1L, quantidade_atual: cant1L });
    if (cant500ml > 0) inserts.push({ id_interno: generarID('F', loteProv, '500ml'), id_lote_base: idBase, produto: loteBaseData.produto, unidade: '500 ml', quantidade_inicial: cant500ml, quantidade_atual: cant500ml });
    if (cant130ml > 0) inserts.push({ id_interno: generarID('F', loteProv, '130ml'), id_lote_base: idBase, produto: loteBaseData.produto, unidade: '130 ml', quantidade_inicial: cant130ml, quantidade_atual: cant130ml });
    
    const { error: insertError } = await supabase
        .from('lotes_fracionados')
        .insert(inserts);

    if (insertError) {
        msgEl.textContent = `❌ Error al insertar fraccionados: ${insertError.message}`;
        return;
    }
    
    msgEl.textContent = `✅ Fraccionamiento concluido! Consumidos ${litrosConsumidos.toFixed(2)} L.`;
    mostrarReporte();
    carregarLotesBaseDropdown(); 
    carregarFracionadosDropdown();
}

async function registrarSalida() {
    const idFracc = document.getElementById('idFraccionadoVenta').value;
    const cantVenta = parseInt(document.getElementById('cantVenta').value) || 0;
    const zona = document.getElementById('zonaVenta').value.trim();
    const responsable = document.getElementById('responsableVenta').value.trim();
    const msgEl = document.getElementById('msgVenta');

    if (!idFracc || !zona || !responsable || cantVenta <= 0) {
        msgEl.textContent = '⚠️ Llene todos los campos y seleccione el fraccionado.';
        return;
    }

    const { data: loteFracData, error: loteFracError } = await supabase
        .from('lotes_fracionados')
        .select('id, produto, unidade, quantidade_atual')
        .eq('id_interno', idFracc)
        .single();

    if (loteFracError || !loteFracData) {
        msgEl.textContent = '❌ Error: Lote Fraccionado no encontrado o error de BD.';
        return;
    }

    if (loteFracData.quantidade_atual < cantVenta) {
        msgEl.textContent = `❌ Stock Insuficiente: Solo ${loteFracData.quantidade_atual} unidades disponibles.`;
        return;
    }

    const novoStockFrac = loteFracData.quantidade_atual - cantVenta;
    const { error: updateError } = await supabase
        .from('lotes_fracionados')
        .update({ quantidade_atual: novoStockFrac })
        .eq('id_interno', idFracc);
    
    if (updateError) {
        msgEl.textContent = `❌ Error al actualizar stock fraccionado: ${updateError.message}`;
        return;
    }

    const { error: saidaError } = await supabase
        .from('saidas')
        .insert({
            id_fracionado: idFracc,
            produto: loteFracData.produto,
            unidade: loteFracData.unidade,
            quantidade: cantVenta,
            zona: zona,
            responsavel: responsable
        });

    if (saidaError) {
        msgEl.textContent = `❌ Error al registrar salida: ${saidaError.message}`;
        return;
    }
    
    msgEl.textContent = `✅ Venta/Salida concluida! Vendidas ${cantVenta} unidades del lote ${idFracc}.`;
    mostrarReporte();
    carregarFracionadosDropdown(); 
}


// ==============================================================================
// 6. REPORTES Y VISUALIZACIÓN
// ==============================================================================

async function mostrarReporte() {
    const { data: lotesBase = [], error: err1 } = await supabase.from('lotes_base').select('*').order('id_interno', { ascending: false });
    const { data: lotesFracionados = [], error: err2 } = await supabase.from('lotes_fracionados').select('*').order('id_interno', { ascending: false });
    const { data: saidas = [], error: err3 } = await supabase.from('saidas').select('*').order('data_saida', { ascending: false });

    if (err1 || err2 || err3) {
        console.error('Error al buscar datos para el reporte:', err1 || err2 || err3);
        document.getElementById('reporteLotesBase').innerHTML = '<p>Error al cargar datos de Supabase. Verifique la conexión y las RLS.</p>';
        return;
    }

    // ------------------------------------
    // Reporte 1: Lotes Base (Litros/Kilos)
    // ------------------------------------
    let htmlLotes = '<table><thead><tr><th>ID Interno</th><th>Producto</th><th>Lote Proveedor</th><th>Entrada (L/K)</th><th>Stock Actual (L/K)</th><th>Semana/Año</th></tr></thead><tbody>';
    
    lotesBase.forEach(lote => {
        const stockMinimo = 10; 
        const rowClass = (lote.quantidade_atual < stockMinimo) ? 'alert-low' : '';

        htmlLotes += `<tr class="${rowClass}">
            <td>${lote.id_interno} 
                <span onclick="eliminarLote('${lote.id_interno}', 'lotes_base')" 
                    style="cursor: pointer; color: red; font-size: 10px; margin-left: 5px;" 
                    title="Eliminar Lote Base (OBS Obligatoria)">
                    [x]
                </span>
            </td>
            <td>${lote.produto}</td>
            <td>${lote.lote_fornecedor}</td>
            <td>${lote.quantidade_inicial.toFixed(2)}</td>
            <td>${lote.quantidade_atual.toFixed(2)} ${lote.quantidade_atual < stockMinimo ? '(¡ALERTA BAJO STOCK!)' : ''}</td>
            <td>${lote.semana_ano_producao}</td>
        </tr>`;
    });
    htmlLotes += '</tbody></table>';
    document.getElementById('reporteLotesBase').innerHTML = htmlLotes;

    // ------------------------------------
    // Reporte 2: Stock Fraccionado (Unidades Detallado)
    // ------------------------------------
    let htmlFrac = '<table><thead><tr><th>ID Interno</th><th>ID Lote Base</th><th>Producto</th><th>Unidad</th><th>Stock Actual</th></tr></thead><tbody>';
    
    lotesFracionados.forEach(lote => {
        const rowClass = (lote.quantidade_atual === 0) ? 'alert-low' : ''; 

        htmlFrac += `<tr class="${rowClass}">
            <td>${lote.id_interno}
                 <span onclick="eliminarLote('${lote.id_interno}', 'lotes_fracionados')" 
                    style="cursor: pointer; color: red; font-size: 10px; margin-left: 5px;" 
                    title="Eliminar Lote Fraccionado (OBS Obligatoria)">
                    [x]
                </span>
            </td>
            <td>${lote.id_lote_base}</td>
            <td>${lote.produto}</td>
            <td>${lote.unidade}</td>
            <td>${lote.quantidade_atual} ${lote.quantidade_atual === 0 ? '(AGOTADO)' : ''}</td>
        </tr>`;
    });
    htmlFrac += '</tbody></table>';
    document.getElementById('reporteFracionados').innerHTML = htmlFrac;


    // ------------------------------------
    // Reporte 3: Trazabilidad (Últimas Salidas)
    // ------------------------------------
    let htmlSalidas = '<table><thead><tr><th>Fecha Salida</th><th>Producto</th><th>Unidad</th><th>Cantidad</th><th>Destino/Zona</th><th>Responsable</th><th>ID Fraccionado</th></tr></thead><tbody>';
    
    saidas.slice(0, 50).forEach(salida => { // Muestra las últimas 50 salidas
        const fecha = new Date(salida.data_saida).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
        htmlSalidas += `<tr>
            <td>${fecha}</td>
            <td>${salida.produto}</td>
            <td>${salida.unidade}</td>
            <td>${salida.quantidade}</td>
            <td>${salida.zona}</td>
            <td>${salida.responsavel}</td>
            <td>${salida.id_fracionado}</td>
        </tr>`;
    });
    htmlSalidas += '</tbody></table>';
    document.getElementById('reporteSalidas').innerHTML = htmlSalidas;
}


// ==============================================================================
// 7. EXPORTACIÓN A CSV
// ==============================================================================

/**
 * Función genérica para exportar datos a CSV.
 * @param {Array<Object>} data - Datos a exportar.
 * @param {string} filename - Nombre del archivo.
 */
function exportToCSV(data, filename) {
    if (data.length === 0) {
        alert("No hay datos para exportar.");
        return;
    }
    const replacer = (key, value) => (value === null ? '' : value);
    const header = Object.keys(data[0]);
    
    // Crear el encabezado y las filas, reemplazando comas y saltos de línea dentro de las celdas
    let csv = [
        header.join(','), 
        ...data.map(row => header.map(fieldName => JSON.stringify(row[fieldName], replacer)).join(','))
    ].join('\n');

    // Crea el BLOB y descarga
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) { 
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}

async function exportarLotesBaseCSV() {
    const { data, error } = await supabase.from('lotes_base').select('*').order('id_interno', { ascending: false });
    if (error) {
        alert('Error al obtener datos de Lotes BASE para exportar: ' + error.message);
        return;
    }
    exportToCSV(data, 'LIMPOTECH_Lotes_Base.csv');
}

async function exportarFraccionadosCSV() {
    const { data, error } = await supabase.from('lotes_fracionados').select('*').order('id_interno', { ascending: false });
    if (error) {
        alert('Error al obtener datos de Stock FRACCIONADO para exportar: ' + error.message);
        return;
    }
    exportToCSV(data, 'LIMPOTECH_Stock_Fraccionado.csv');
}