import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const WEB = 'http://localhost:3000';
const PASSWORD = 'MotoFlow2026!';
const SHOTS = fileURLToPath(new URL('./capturas/', import.meta.url));
mkdirSync(SHOTS, { recursive: true });
const results = [];

function check(name, ok, detail = '') {
  results.push(ok);
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) {
    throw new Error(name);
  }
}

async function pick(select, pattern) {
  const value = await select.locator('option', { hasText: pattern }).first().getAttribute('value');
  await select.selectOption(value);
}

async function seen(locator, timeout = 8000) {
  try {
    await locator.first().waitFor({ state: 'visible', timeout });
    return true;
  } catch {
    return false;
  }
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });

async function as(email) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: 'es-BO' });
  const page = await context.newPage();
  await page.goto(`${WEB}/login`);
  await page.getByLabel('Correo electrónico').fill(`${email}@motoflow.local`);
  await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await page.waitForURL(`${WEB}/`);
  return page;
}

async function until(page, url, predicate, label, attempts = 20) {
  for (let i = 0; i < attempts; i++) {
    await page.goto(url);
    if (await predicate()) {
      check(label, true);
      return;
    }
    await page.waitForTimeout(700);
  }
  check(label, false);
}

try {
  const bad = await browser.newContext();
  const badPage = await bad.newPage();
  await badPage.goto(`${WEB}/login`);
  await badPage.getByLabel('Correo electrónico').fill('admin@motoflow.local');
  await badPage.getByLabel('Contraseña', { exact: true }).fill('incorrecta');
  await badPage.getByRole('button', { name: 'Ingresar' }).click();
  check('Login con contraseña incorrecta muestra el error', await seen(badPage.getByRole('alert').getByText('no son correctos')));

  const stamp = String(Date.now());
  const unitColor = `Gris ${stamp.slice(-5)}`;
  const admin = await as('admin');
  await admin.goto(`${WEB}/catalogo/nueva-unidad`);
  await admin.getByLabel('Versión').selectOption({ index: 1 });
  await admin.getByLabel('VIN').fill(`E2EWEB${stamp.slice(-11)}`);
  await admin.getByLabel('Color').fill(unitColor);
  await admin.getByRole('button', { name: 'Registrar unidad' }).click();
  await admin.waitForURL(/\/catalogo\?status=available/);
  check('El administrador registra una unidad en el catálogo', await seen(admin.getByText(unitColor)));

  const sales = await as('asesor');
  check('El asesor ve el resumen con ventas del mes', await seen(sales.getByText('Ventas del mes')));
  await sales.screenshot({ path: `${SHOTS}01-resumen-asesor.png`, fullPage: true });

  await sales.getByRole('link', { name: 'Mi cuenta' }).first().click();
  await sales.waitForURL(`${WEB}/cuenta`);
  await sales.getByLabel('Contraseña actual').fill('incorrecta');
  await sales.getByLabel('Contraseña nueva', { exact: true }).fill('OtraClave2027!');
  await sales.getByLabel('Repite la contraseña nueva').fill('OtraClave2027!');
  await sales.getByRole('button', { name: 'Cambiar contraseña' }).click();
  check('Mi cuenta no cambia la contraseña si la actual es incorrecta',
    await seen(sales.getByRole('alert').getByText('no es correcta')));
  await sales.screenshot({ path: `${SHOTS}07-mi-cuenta.png`, fullPage: true });

  const doc = String(Date.now()).slice(-8);
  await sales.goto(`${WEB}/clientes/nuevo`);
  await sales.getByLabel('Nombre completo').fill('Lucía Rocha');
  await sales.getByLabel('Documento (CI o NIT)').fill(doc);
  await sales.getByLabel('Teléfono').fill('71234567');
  await sales.getByLabel('Correo electrónico').fill('lucia@example.com');
  await sales.getByRole('button', { name: 'Guardar cliente' }).click();
  await sales.waitForURL(/\/clientes\/[0-9a-f-]+$/);
  check('Alta de cliente por formulario', await seen(sales.getByRole('heading', { name: 'Lucía Rocha' })));

  await sales.getByRole('link', { name: 'Nueva oportunidad' }).click();
  await sales.waitForURL(/oportunidades\/nueva/);
  await sales.getByLabel('¿Cómo llegó?').selectOption('walk_in');
  await sales.getByLabel('Moto de interés').fill('Una moto para ir al trabajo');
  await sales.getByLabel('Presupuesto (Bs)').fill('60000');
  await sales.getByRole('button', { name: 'Abrir oportunidad' }).click();
  await sales.waitForURL(/oportunidades\/[0-9a-f-]+$/);
  check('El asesor abre una oportunidad y queda como vendedor',
    await seen(sales.getByRole('main').getByText('Ana Rojas')) && await seen(sales.getByRole('main').getByText('Nueva', { exact: true })));
  await sales.getByLabel('Tipo de actividad').selectOption('test_drive');
  await sales.getByLabel('Detalle').fill('Probó la moto en el circuito');
  await sales.getByRole('button', { name: 'Registrar', exact: true }).click();
  check('La prueba de manejo queda en la bitácora y mueve la etapa',
    await seen(sales.getByText('Probó la moto en el circuito')) &&
      await seen(sales.locator('[aria-current="step"]', { hasText: 'Prueba de manejo' })));
  await sales.screenshot({ path: `${SHOTS}08-oportunidad.png`, fullPage: true });

  await sales.getByRole('link', { name: 'Cotizar', exact: true }).click();
  await sales.waitForURL(/cotizaciones\/nueva\?oportunidad=/);
  await pick(sales.getByLabel('Unidad disponible'), unitColor);
  await sales.getByLabel('Accesorio 1').fill('Casco certificado');
  await sales.getByLabel('Precio (Bs)').first().fill('800');
  await sales.getByLabel('Descuento').selectOption('amount');
  await sales.getByLabel('Monto (Bs)').fill('500');
  await sales.getByRole('button', { name: 'Crear cotización' }).click();
  await sales.waitForURL(/cotizaciones\/[0-9a-f-]+$/);
  check('Cotización creada con accesorio y descuento', await seen(sales.getByText('Casco certificado')));
  check('La cotización muestra el vendedor y su oportunidad',
    await seen(sales.getByRole('main').getByText('Ana Rojas')) && await seen(sales.getByRole('link', { name: 'Ver oportunidad' })));
  await sales.screenshot({ path: `${SHOTS}02-cotizacion.png`, fullPage: true });

  await sales.getByRole('button', { name: 'Enviar al cliente' }).click();
  await sales.getByText('Enviada', { exact: true }).waitFor();
  await sales.getByRole('button', { name: 'Aceptar y reservar' }).click();
  await sales.getByRole('link', { name: 'Ver reserva' }).waitFor();
  const reservationUrl = WEB + (await sales.getByRole('link', { name: 'Ver reserva' }).getAttribute('href'));
  await until(sales, reservationUrl, () => seen(sales.getByRole('button', { name: 'Confirmar venta' }), 2500),
    'La reserva pasa a ACTIVA (saga con Motorcycle)');

  await sales.getByLabel('Método de pago').selectOption('card');
  await sales.getByLabel('Referencia de pago').fill('0000');
  await sales.getByRole('button', { name: 'Confirmar venta' }).click();
  check('Tarjeta 0000 rechazada con mensaje claro', await seen(sales.getByRole('alert').getByText('rechazada')));
  await sales.getByLabel('Referencia de pago').fill('4242');
  await sales.getByRole('button', { name: 'Confirmar venta' }).click();
  await sales.waitForURL(/\/ventas\/[0-9a-f-]+$/);
  const saleUrl = sales.url();
  await until(sales, saleUrl, () => seen(sales.getByRole('button', { name: 'Registrar entrega' }), 2500),
    'La venta queda LISTA PARA ENTREGA');
  await sales.getByLabel('Notas de entrega (opcional)').fill('Entregada con casco');
  await sales.getByRole('button', { name: 'Registrar entrega' }).click();
  await sales.getByText('Entregada', { exact: true }).first().waitFor();
  await until(sales, saleUrl, () => seen(sales.getByText('Propietario registrado'), 1500),
    'Motorcycle asigna el propietario');
  check('La venta conserva al vendedor', await seen(sales.getByRole('main').getByText('Ana Rojas')));
  const datasheetHref = await sales.getByRole('link', { name: 'Descargar ficha técnica (PDF)' }).getAttribute('href');
  const datasheet = await sales.request.get(WEB + datasheetHref);
  const pdfBytes = await datasheet.body();
  check('La ficha técnica se descarga en PDF desde la venta',
    datasheet.ok() && datasheet.headers()['content-type'].startsWith('application/pdf') &&
      pdfBytes.subarray(0, 4).toString() === '%PDF', `${pdfBytes.length} bytes`);
  await sales.goto(`${WEB}/ventas/oportunidades?etapa=won`);
  check('La oportunidad figura como ganada', await seen(sales.getByText('Una moto para ir al trabajo')));
  await sales.goto(`${WEB}/ventas/vendedores`);
  check('Resultados del mes por vendedor', await seen(sales.getByRole('row', { name: /Ana Rojas/ })));

  const reception = await as('recepcion');
  await until(reception, `${WEB}/taller/nueva?buscar=${encodeURIComponent('Lucía')}`,
    () => seen(reception.getByRole('button', { name: 'Crear orden' }), 2500), 'Workshop conoce la moto entregada');
  await reception.getByLabel('Motivo de ingreso').fill('Primer mantenimiento');
  await reception.getByLabel('Kilometraje de ingreso').fill('1000');
  await reception.getByRole('button', { name: 'Crear orden' }).click();
  await reception.waitForURL(/\/taller\/[0-9a-f-]+$/);
  const orderUrl = reception.url();
  check('Recepción crea la orden', await seen(reception.getByText('Recibida').first()));

  const manager = await as('jefe');
  await manager.goto(orderUrl);
  await pick(manager.getByLabel('Técnico'), /Jorge Vargas/);
  await manager.getByRole('button', { name: 'Asignar técnico' }).click();
  await manager.getByRole('button', { name: 'Reasignar técnico' }).waitFor();
  check('El jefe asigna al técnico (DIAGNÓSTICO)', await seen(manager.getByText('Diagnóstico').first()));

  const technician = await as('tecnico');
  await technician.goto(orderUrl);
  await technician.getByLabel('Diagnóstico').fill('Cambio de aceite y filtro');
  await technician.getByRole('button', { name: 'Guardar diagnóstico' }).click();
  await technician.getByRole('button', { name: 'Iniciar trabajo' }).click();
  await technician.getByRole('button', { name: 'Agregar trabajo' }).waitFor();
  check('El técnico diagnostica e inicia (EN PROCESO)', true);
  await technician.getByLabel('Trabajo realizado').fill('Cambio de aceite');
  await technician.getByLabel('Mano de obra (Bs)').fill('80');
  await technician.getByRole('button', { name: 'Agregar trabajo' }).click();
  await technician.getByRole('listitem').filter({ hasText: 'Jorge Vargas' }).filter({ hasText: 'Cambio de aceite' }).first().waitFor();
  await pick(technician.getByLabel('Repuesto'), /Filtro de aceite/);
  await technician.getByRole('button', { name: 'Pedir repuesto' }).click();
  await until(technician, orderUrl, () => seen(technician.getByRole('button', { name: 'Registrar uso' }), 2500),
    'Inventory reserva el repuesto');
  await technician.getByRole('button', { name: 'Registrar uso' }).click();
  await technician.waitForTimeout(800);
  await technician.getByRole('button', { name: 'Enviar a control' }).click();
  await technician.waitForTimeout(800);
  await technician.goto(orderUrl);
  check('El técnico envía a CONTROL', await seen(technician.getByText('Control', { exact: true }).first()));
  await technician.screenshot({ path: `${SHOTS}03-orden-tecnico.png`, fullPage: true });

  await manager.goto(orderUrl);
  await manager.getByRole('button', { name: 'Aprobar control' }).click();
  await manager.waitForTimeout(800);
  await reception.goto(orderUrl);
  await reception.getByRole('button', { name: 'Entregar moto' }).click();
  await reception.waitForTimeout(800);
  await reception.goto(orderUrl);
  check('Recepción entrega la moto (ENTREGADA)', await seen(reception.getByText('Entregada').first()));

  await reception.locator('a[href*="/taller/historial?identificador="]').first().click();
  await reception.waitForURL(/historial/);
  check('El historial por VIN muestra el servicio', await seen(reception.getByText('Primer mantenimiento')));
  await reception.screenshot({ path: `${SHOTS}04-historial.png`, fullPage: true });

  await manager.goto(`${WEB}/`);
  await manager.screenshot({ path: `${SHOTS}05-resumen-jefe.png`, fullPage: true });
  await technician.goto(`${WEB}/notificaciones`);
  check('El técnico recibió el aviso de orden asignada', await seen(technician.getByText(/Nueva orden asignada/).first()));

  const mobile = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const phone = await mobile.newPage();
  await phone.goto(`${WEB}/login`);
  await phone.getByLabel('Correo electrónico').fill('tecnico@motoflow.local');
  await phone.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
  await phone.getByRole('button', { name: 'Ingresar' }).click();
  await phone.waitForURL(`${WEB}/`);
  await phone.goto(orderUrl);
  await phone.getByText('Historial de estados').waitFor();
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check('Sin scroll horizontal en celular (375 px)', !overflow);
  await phone.screenshot({ path: `${SHOTS}06-orden-celular.png`, fullPage: true });
} finally {
  console.log(`\n${results.filter(Boolean).length}/${results.length} verificaciones de interfaz OK`);
  await browser.close();
}
