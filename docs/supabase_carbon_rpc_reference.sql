-- supabase_carbon_rpc_reference.sql
-- Referencia endurecida con RLS habilitado (solo lectura pública de catálogos).
-- En la arquitectura actual de HormigónIA, el cálculo corre en FastAPI (backend/optimizacion/).

create table if not exists public.cement_emission_factors (
  codigo text primary key,
  nombre text not null,
  clinker_pct_tipico text,
  factor_co2_kg_por_kg numeric(5,3) not null check (factor_co2_kg_por_kg >= 0),
  activo boolean default true
);

create table if not exists public.epd_carbon_benchmarks (
  clase text primary key,
  mpa_min numeric(5,2) not null,
  mpa_max numeric(5,2) not null,
  n_mezclas integer not null,
  bajo_carbono_p20_gwp numeric(6,1) not null,
  mediana_p50_gwp numeric(6,1) not null,
  alto_carbono_p80_gwp numeric(6,1) not null,
  intensidad_kg_co2_por_mpa numeric(5,2) not null
);

alter table public.cement_emission_factors enable row level security;
alter table public.epd_carbon_benchmarks enable row level security;

drop policy if exists "cement_factors_read_all" on public.cement_emission_factors;
create policy "cement_factors_read_all" on public.cement_emission_factors
  for select to anon, authenticated using (true);

drop policy if exists "epd_benchmarks_read_all" on public.epd_carbon_benchmarks;
create policy "epd_benchmarks_read_all" on public.epd_carbon_benchmarks
  for select to anon, authenticated using (true);

-- Seed cementos IRAM 50000 + LC3
insert into public.cement_emission_factors (codigo, nombre, clinker_pct_tipico, factor_co2_kg_por_kg) values
  ('CPN', 'Cemento Portland Normal (CPN)', '90-95%', 0.830),
  ('CPF', 'Cemento Portland con Filler Calcáreo (CPF)', '75-85%', 0.700),
  ('CPC', 'Cemento Portland Compuesto (CPC)', '65-75%', 0.620),
  ('CPE', 'Cemento Portland con Escoria (CPE)', '65-75%', 0.580),
  ('CPP', 'Cemento Portland Puzolánico (CPP)', '55-75%', 0.560),
  ('LC3', 'Cemento de Arcilla Calcinada y Caliza (LC3)', '45-55%', 0.500),
  ('CAH', 'Cemento de Alto Horno (CAH)', '25-65%', 0.420)
on conflict (codigo) do update set
  nombre = excluded.nombre,
  clinker_pct_tipico = excluded.clinker_pct_tipico,
  factor_co2_kg_por_kg = excluded.factor_co2_kg_por_kg;

-- Seed benchmarks EPD (N = 35.755 mezclas estructurales a 28 días, techo H-30 en 30.5 MPa)
insert into public.epd_carbon_benchmarks (clase, mpa_min, mpa_max, n_mezclas, bajo_carbono_p20_gwp, mediana_p50_gwp, alto_carbono_p80_gwp, intensidad_kg_co2_por_mpa) values
  ('H-17', 13.5, 19.0, 1520, 236.0, 285.0, 337.0, 17.58),
  ('H-21', 19.0, 22.5, 6036, 253.0, 307.0, 378.0, 14.75),
  ('H-25', 22.5, 26.0, 3043, 264.0, 321.0, 394.0, 13.26),
  ('H-30', 26.0, 30.5, 10686, 279.0, 345.0, 421.0, 12.51),
  ('H-35', 30.5, 36.5, 10129, 303.0, 375.0, 452.0, 11.25),
  ('H-40', 36.5, 43.0, 3181, 313.0, 391.0, 481.0, 9.57),
  ('H-45', 43.0, 50.0, 537, 316.4, 394.0, 466.8, 8.29),
  ('H-50+', 50.0, 85.0, 623, 303.0, 362.0, 448.2, 6.11)
on conflict (clase) do update set
  mpa_min = excluded.mpa_min,
  mpa_max = excluded.mpa_max,
  bajo_carbono_p20_gwp = excluded.bajo_carbono_p20_gwp,
  mediana_p50_gwp = excluded.mediana_p50_gwp,
  alto_carbono_p80_gwp = excluded.alto_carbono_p80_gwp;

-- RPC server-side de referencia (con validaciones explícitas y search_path seguro)
create or replace function public.calcular_huella_hormigon(
  p_tipo_cemento text,
  p_cemento_kg numeric,
  p_agua_kg numeric,
  p_agregado_grueso_kg numeric,
  p_agregado_fino_kg numeric,
  p_resistencia_mpa numeric,
  p_escoria_kg numeric default 0,
  p_ceniza_kg numeric default 0,
  p_superplastificante_kg numeric default 0,
  p_perfil_transporte text default 'medio',
  p_factor_custom numeric default null
)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  v_factor_cemento numeric;
  v_nombre_cemento text;
  v_gwp_a2_a3 numeric;
  v_gwp_cemento numeric;
  v_gwp_adiciones numeric;
  v_gwp_otros numeric;
  v_gwp_total numeric;
  v_bench record;
  v_diff_pct numeric;
  v_nivel text;
  v_etiqueta text;
  v_color text;
begin
  if p_cemento_kg is null or p_cemento_kg <= 0 then
    raise exception 'p_cemento_kg debe ser mayor que 0';
  end if;
  if p_resistencia_mpa is null or p_resistencia_mpa <= 0 then
    raise exception 'p_resistencia_mpa debe ser mayor que 0';
  end if;
  if coalesce(p_agua_kg, 0) < 0 or coalesce(p_agregado_grueso_kg, 0) < 0 or coalesce(p_agregado_fino_kg, 0) < 0 then
    raise exception 'Las masas de materiales no pueden ser negativas';
  end if;

  if upper(trim(p_tipo_cemento)) = 'CUSTOM' then
    if p_factor_custom is null or p_factor_custom <= 0 then
      raise exception 'Debe indicar p_factor_custom > 0 cuando p_tipo_cemento es CUSTOM';
    end if;
    v_factor_cemento := p_factor_custom;
    v_nombre_cemento := 'Cemento Personalizado (EPD fabricante)';
  else
    select factor_co2_kg_por_kg, nombre
      into v_factor_cemento, v_nombre_cemento
    from public.cement_emission_factors
    where codigo = upper(trim(p_tipo_cemento)) and activo = true;

    if v_factor_cemento is null then
      raise exception 'Tipo de cemento no válido: %', p_tipo_cemento;
    end if;
  end if;

  v_gwp_a2_a3 := case lower(trim(coalesce(p_perfil_transporte, 'medio')))
    when 'cercano' then 25.0
    when 'lejano'  then 55.0
    else 35.0
  end;

  v_gwp_cemento   := p_cemento_kg * v_factor_cemento;
  v_gwp_adiciones := (coalesce(p_escoria_kg, 0) * 0.08) + (coalesce(p_ceniza_kg, 0) * 0.02);
  v_gwp_otros     := (coalesce(p_agua_kg, 0) * 0.001) + (coalesce(p_superplastificante_kg, 0) * 1.50)
                     + (coalesce(p_agregado_grueso_kg, 0) * 0.008) + (coalesce(p_agregado_fino_kg, 0) * 0.005);
  v_gwp_total     := round(v_gwp_cemento + v_gwp_adiciones + v_gwp_otros + v_gwp_a2_a3, 1);

  select * into v_bench
  from public.epd_carbon_benchmarks
  where p_resistencia_mpa >= mpa_min and p_resistencia_mpa < mpa_max
  limit 1;

  if v_bench is null then
    if p_resistencia_mpa < 13.5 then
      select * into v_bench from public.epd_carbon_benchmarks order by mpa_min asc limit 1;
    else
      select * into v_bench from public.epd_carbon_benchmarks order by mpa_max desc limit 1;
    end if;
  end if;

  v_diff_pct := round(((v_gwp_total - v_bench.mediana_p50_gwp) / v_bench.mediana_p50_gwp) * 100.0, 1);

  if v_gwp_total <= v_bench.bajo_carbono_p20_gwp then
    v_nivel := 'bajo_carbono'; v_etiqueta := 'Bajo carbono (<= P20)'; v_color := 'green';
  elsif v_gwp_total <= v_bench.mediana_p50_gwp then
    v_nivel := 'mejor_que_mediana'; v_etiqueta := 'Mejor que la mediana (P20–P50)'; v_color := 'blue';
  elsif v_gwp_total <= v_bench.alto_carbono_p80_gwp then
    v_nivel := 'sobre_mediana'; v_etiqueta := 'Por encima de la mediana (P50–P80)'; v_color := 'amber';
  else
    v_nivel := 'alto_carbono'; v_etiqueta := 'Alto carbono (> P80)'; v_color := 'red';
  end if;

  return jsonb_build_object(
    'cemento', jsonb_build_object(
      'codigo', upper(trim(p_tipo_cemento)),
      'nombre', v_nombre_cemento,
      'factor_aplicado_kg_co2_por_kg', v_factor_cemento
    ),
    'gwp_kg_co2_m3', v_gwp_total,
    'desglose', jsonb_build_object(
      'a1_cemento', round(v_gwp_cemento, 1),
      'a1_adiciones', round(v_gwp_adiciones, 1),
      'a1_aridos_agua_aditivos', round(v_gwp_otros, 1),
      'a2_a3_transporte_planta', v_gwp_a2_a3
    ),
    'intensidad_kg_co2_por_mpa', round(v_gwp_total / p_resistencia_mpa, 2),
    'benchmark_epd', jsonb_build_object(
      'clase', v_bench.clase,
      'p20_bajo_carbono', v_bench.bajo_carbono_p20_gwp,
      'p50_mediana', v_bench.mediana_p50_gwp,
      'p80_alto_carbono', v_bench.alto_carbono_p80_gwp,
      'diferencia_vs_mediana_pct', v_diff_pct
    ),
    'semaforo', jsonb_build_object(
      'nivel', v_nivel,
      'etiqueta', v_etiqueta,
      'color', v_color
    )
  );
end;
$$;
