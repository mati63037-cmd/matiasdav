/**
 * TurnoPro - Lógica de la Aplicación
 */

// --- CONFIGURACIÓN ---
const SUPABASE_URL = 'https://zotegdltootqqruokixc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_SfjJn3jNhn4q0yNacXJRig_YwozHNk7';
const WHATSAPP_NUMBER = '543855816238';

// Inicializar cliente de Supabase
const { createClient } = supabase;
const _supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// --- ESTADO DE LA APP ---
let currentDate = new Date();
let selectedDate = null;
let selectedSlot = null;

// --- ELEMENTOS DEL DOM ---
const calendarDays = document.getElementById('calendar-days');
const currentMonthText = document.getElementById('current-month');
const slotsContainer = document.getElementById('slots-container');
const selectedDateDisplay = document.getElementById('selected-date-display');
const bookingForm = document.getElementById('booking-form');

// Pasos
const steps = {
    1: document.getElementById('step-1'),
    2: document.getElementById('step-2'),
    3: document.getElementById('step-3')
};

// --- INICIALIZACIÓN ---
document.addEventListener('DOMContentLoaded', () => {
    renderCalendar();
    
    // Event Listeners Navegación Calendario
    document.getElementById('prev-month').addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() - 1);
        renderCalendar();
    });
    
    document.getElementById('next-month').addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() + 1);
        renderCalendar();
    });

    // Botones de "Volver"
    document.getElementById('back-to-cal').addEventListener('click', () => showStep(1));
    document.getElementById('back-to-slots').addEventListener('click', () => showStep(2));

    // Formulario
    bookingForm.addEventListener('submit', handleBooking);
});

// --- FUNCIONES DE UI ---

function showStep(stepNumber) {
    Object.values(steps).forEach(step => step.classList.remove('active'));
    steps[stepNumber].classList.add('active');
}

function renderCalendar() {
    calendarDays.innerHTML = '';
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const lastDateOfMonth = new Date(year, month + 1, 0).getDate();

    currentMonthText.textContent = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(currentDate);

    // Días vacíos para el inicio de mes
    for (let i = 0; i < firstDayOfMonth; i++) {
        const emptyDiv = document.createElement('div');
        calendarDays.appendChild(emptyDiv);
    }

    // Renderizar días
    for (let i = 1; i <= lastDateOfMonth; i++) {
        const dayElement = document.createElement('div');
        dayElement.classList.add('day');
        dayElement.textContent = i;

        const dateString = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
        const dateObj = new Date(year, month, i);
        
        // Deshabilitar días pasados
        if (dateObj < new Date().setHours(0,0,0,0)) {
            dayElement.classList.add('disabled');
        } else {
            dayElement.addEventListener('click', (e) => selectDate(dateString, e.target));
        }

        // Marcar hoy
        if (dateObj.toDateString() === new Date().toDateString()) {
            dayElement.classList.add('today');
        }

        calendarDays.appendChild(dayElement);
    }
}

async function selectDate(date, element) {
    selectedDate = date;
    selectedDateDisplay.textContent = new Date(date + 'T00:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
    
    // Limpiar selección anterior en el calendario UI
    document.querySelectorAll('.day').forEach(d => d.classList.remove('selected'));
    element.classList.add('selected');

    await loadSlots(date);
    showStep(2);
}

async function loadSlots(date) {
    slotsContainer.innerHTML = '<p style="grid-column: 1/-1; text-align:center;">Cargando horarios...</p>';
    
    // Horarios simulados (9am a 18pm, cada 30 min)
    const allSlots = [
        "09:00", "09:30", "10:00", "10:30", "11:00", "11:30", 
        "12:00", "12:30", "14:00", "14:30", "15:00", "15:30", 
        "16:00", "16:30", "17:00", "17:30"
    ];

    let occupiedSlots = [];

    // Traer turnos reales de Supabase
    try {
        const { data, error } = await _supabase
            .from('appointments')
            .select('time')
            .eq('date', date);
        
        if (data) occupiedSlots = data.map(t => t.time.substring(0, 5));
        if (error) throw error;
    } catch (err) {
        console.error("Error cargando turnos:", err);
    }

    slotsContainer.innerHTML = '';
    allSlots.forEach(time => {
        const isOccupied = occupiedSlots.includes(time);
        const slotEl = document.createElement('div');
        slotEl.classList.add('slot');
        if (isOccupied) slotEl.classList.add('occupied');
        slotEl.textContent = time;

        if (!isOccupied) {
            slotEl.addEventListener('click', () => {
                document.querySelectorAll('.slot').forEach(s => s.classList.remove('selected'));
                slotEl.classList.add('selected');
                selectedSlot = time;
                setTimeout(() => showStep(3), 300);
            });
        }

        slotsContainer.appendChild(slotEl);
    });
}

// --- LOGICA DE RESERVA ---

async function handleBooking(e) {
    e.preventDefault();
    
    const userName = document.getElementById('user-name').value;
    const userPhone = document.getElementById('user-phone').value;
    const serviceType = document.getElementById('service-type').value;

    const bookingData = {
        date: selectedDate,
        time: selectedSlot,
        user_name: userName,
        user_phone: userPhone,
        service: serviceType
    };

    // 1. Guardar en Supabase
    try {
        const { error } = await _supabase
            .from('appointments')
            .insert([bookingData]);

        if (error) throw error;

        // 2. Mostrar éxito y Redirigir a WhatsApp
        document.getElementById('success-modal').classList.add('active');

        const message = `*COMPROBANTE DE TURNO*%0A%0A` +
            `*Nombre:* ${userName}%0A` +
            `*Fecha:* ${selectedDate}%0A` +
            `*Hora:* ${selectedSlot}%0A` +
            `*Servicio:* ${serviceType}%0A%0A` +
            `_Enviado desde TurnoPro_`;

        const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${message}`;

        setTimeout(() => {
            window.open(whatsappUrl, '_blank');
            document.getElementById('success-modal').classList.remove('active');
            showStep(1);
            bookingForm.reset();
        }, 2500);

    } catch (err) {
        alert("Error al guardar el turno: " + (err.message || "Inténtalo de nuevo"));
        console.error(err);
    }
}

document.getElementById('close-modal').addEventListener('click', () => {
    document.getElementById('success-modal').classList.remove('active');
});
