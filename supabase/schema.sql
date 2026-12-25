-- =====================================================================
--  Chatly — Supabase sxemasi (profillar, chatlar, guruhlar, fayllar, qo‘ng‘iroqlar)
--
--  Qanday ishga tushiriladi:
--    Supabase Dashboard → SQL Editor → New query → shu faylni to‘liq
--    joylashtiring → Run.
--
--  • Skriptni qayta ishga tushirish xavfsiz (idempotent).
--  • Loyihadagi mavjud "profiles" jadvaliga va boshqa funksiyalarga
--    tegilmaydi — Chatly’ning barcha obyektlari "chatly_" prefiksi bilan.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Profillar jadvali
-- ---------------------------------------------------------------------
create table if not exists public.chatly_profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  name        text not null default '' check (char_length(name) <= 64),
  bio         text not null default '' check (char_length(bio) <= 140),
  avatar      text check (avatar is null or char_length(avatar) <= 400000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.chatly_profiles is 'Chatly foydalanuvchi profillari (ochiq katalog: ism, username, bio, avatar)';


-- ---------------------------------------------------------------------
-- 2. Ruxsatlar va RLS
--    • Tizimga kirgan har bir foydalanuvchi profillarni ko‘ra oladi
--      (kontakt qidirish uchun kerak).
--    • Har kim faqat o‘z profilini yaratadi va tahrirlaydi.
--    • Mehmonlar (anon) jadvalni umuman ko‘rmaydi.
-- ---------------------------------------------------------------------
alter table public.chatly_profiles enable row level security;

revoke all on table public.chatly_profiles from anon, authenticated;
grant select on table public.chatly_profiles to authenticated;
grant insert (id, username, name, bio, avatar) on table public.chatly_profiles to authenticated;
grant update (username, name, bio, avatar) on table public.chatly_profiles to authenticated;

drop policy if exists "chatly_profiles: read" on public.chatly_profiles;
create policy "chatly_profiles: read"
  on public.chatly_profiles for select
  to authenticated
  using (true);

drop policy if exists "chatly_profiles: insert own" on public.chatly_profiles;
create policy "chatly_profiles: insert own"
  on public.chatly_profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "chatly_profiles: update own" on public.chatly_profiles;
create policy "chatly_profiles: update own"
  on public.chatly_profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);


-- ---------------------------------------------------------------------
-- 3. updated_at avtomatik yangilanadi
-- ---------------------------------------------------------------------
create or replace function public.chatly_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists chatly_profiles_touch on public.chatly_profiles;
create trigger chatly_profiles_touch
  before update on public.chatly_profiles
  for each row execute function public.chatly_touch_updated_at();


-- ---------------------------------------------------------------------
-- 4. Ro‘yxatdan o‘tganda profil avtomatik yaratiladi
--    (ism, username va avatar signUp’dagi user_metadata’dan olinadi).
--    Xato bo‘lsa ham ro‘yxatdan o‘tish to‘xtamaydi — ilova profilni
--    birinchi kirishda o‘zi yaratadi.
-- ---------------------------------------------------------------------
create or replace function public.chatly_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta      jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  short_id  text  := substr(replace(new.id::text, '-', ''), 1, 8);
  base      text;
  candidate text;
begin
  base := regexp_replace(lower(coalesce(meta ->> 'username', '')), '[^a-z0-9_]', '', 'g');
  if char_length(base) < 3 then
    base := 'user_' || short_id;
  end if;
  base := left(base, 24);

  candidate := base;
  if exists (select 1 from public.chatly_profiles where username = candidate) then
    candidate := left(base, 19) || '_' || left(short_id, 4);
  end if;

  insert into public.chatly_profiles (id, username, name, avatar)
  values (
    new.id,
    candidate,
    left(coalesce(nullif(trim(meta ->> 'name'), ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), candidate), 64),
    nullif(meta ->> 'avatar', '')
  )
  on conflict (id) do nothing;

  return new;
exception when others then
  raise warning 'chatly_handle_new_user: %', sqlerrm;
  return new;
end;
$$;

drop trigger if exists chatly_on_auth_user_created on auth.users;
create trigger chatly_on_auth_user_created
  after insert on auth.users
  for each row execute function public.chatly_handle_new_user();


-- ---------------------------------------------------------------------
-- 5. Username bo‘shligini tekshirish (ro‘yxatdan o‘tish formasida)
--    Faqat true/false qaytaradi — boshqa ma’lumot oshkor bo‘lmaydi.
-- ---------------------------------------------------------------------
create or replace function public.chatly_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from public.chatly_profiles
    where username = lower(trim(p_username))
      and id is distinct from auth.uid()
  );
$$;


-- ---------------------------------------------------------------------
-- 6. Foydalanuvchi o‘z hisobini o‘chirishi (Sozlamalar → Hisobni o‘chirish)
--    auth.users’dan o‘chiriladi, chatly_profiles esa cascade bilan.
-- ---------------------------------------------------------------------
create or replace function public.chatly_delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Tizimga kirilmagan' using errcode = '28000';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;


-- ---------------------------------------------------------------------
-- 7. Chat jadvallari
-- ---------------------------------------------------------------------

-- Oxirgi marta qachon online bo‘lgani (faqat chatly_touch_last_seen() yozadi)
alter table public.chatly_profiles add column if not exists last_seen_at timestamptz;

-- Shaxsiy chatlar va guruhlar. private_key — ikki kishi o‘rtasida bitta chat bo‘lishini kafolatlaydi
create table if not exists public.chatly_chats (
  id           uuid primary key default gen_random_uuid(),
  type         text not null check (type in ('private', 'group')),
  name         text not null default '' check (char_length(name) <= 64),
  description  text not null default '' check (char_length(description) <= 255),
  avatar       text check (avatar is null or char_length(avatar) <= 400000),
  private_key  text unique,
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint chatly_chats_shape check (
    (type = 'private' and private_key is not null) or
    (type = 'group' and private_key is null and char_length(btrim(name)) > 0)
  )
);

-- A’zolar va har kimning shu chatdagi shaxsiy sozlamalari
create table if not exists public.chatly_members (
  chat_id       uuid not null references public.chatly_chats (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  role          text not null default 'member' check (role in ('owner', 'member')),
  joined_at     timestamptz not null default clock_timestamp(),
  last_read_at  timestamptz not null default now(),
  cleared_at    timestamptz,                    -- tarix faqat shu odam uchun tozalangan vaqt
  hidden        boolean not null default false, -- ro‘yxatdan olib tashlangan (yangi xabar kelsa qaytadi)
  pinned        boolean not null default false,
  muted         boolean not null default false,
  primary key (chat_id, user_id)
);
create index if not exists chatly_members_user_idx on public.chatly_members (user_id);

create table if not exists public.chatly_messages (
  id          uuid primary key default gen_random_uuid(),
  chat_id     uuid not null references public.chatly_chats (id) on delete cascade,
  sender_id   uuid default auth.uid() references auth.users (id) on delete set null,
  kind        text not null default 'text' check (kind in ('text', 'system', 'call')),
  text        text not null default '' check (char_length(text) <= 4096),
  attachment  jsonb,   -- { kind: image|file, path, name, size, mime, width, height }
  meta        jsonb,   -- tizim xabari yoki qo‘ng‘iroq tafsiloti (faqat server yozadi)
  reply_to    uuid references public.chatly_messages (id) on delete set null,
  edited_at   timestamptz,
  created_at  timestamptz not null default clock_timestamp(),
  constraint chatly_messages_not_empty check (kind <> 'text' or attachment is not null or char_length(btrim(text)) > 0),
  -- Fayl aynan shu chat papkasida bo‘lishi shart
  constraint chatly_messages_attachment check (
    attachment is null or (
      coalesce(attachment ->> 'kind' in ('image', 'file'), false)
      and coalesce(starts_with(attachment ->> 'path', chat_id::text || '/'), false)
      and char_length(attachment::text) <= 2000
    )
  )
);
create index if not exists chatly_messages_chat_idx on public.chatly_messages (chat_id, created_at desc);
create index if not exists chatly_messages_reply_idx on public.chatly_messages (reply_to) where reply_to is not null;

-- Har bir odam bitta xabarga bitta reaksiya qo‘yadi
create table if not exists public.chatly_reactions (
  message_id  uuid not null references public.chatly_messages (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  chat_id     uuid not null references public.chatly_chats (id) on delete cascade,
  emoji       text not null check (char_length(emoji) between 1 and 16),
  created_at  timestamptz not null default now(),
  primary key (message_id, user_id)
);

create table if not exists public.chatly_contacts (
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  contact_id  uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (owner_id, contact_id),
  check (owner_id <> contact_id)
);

-- Qo‘ng‘iroqlar (ovoz va video serverdan o‘tmaydi — brauzerlar WebRTC orqali to‘g‘ridan-to‘g‘ri ulanadi)
create table if not exists public.chatly_calls (
  id             uuid primary key default gen_random_uuid(),
  chat_id        uuid not null references public.chatly_chats (id) on delete cascade,
  caller_id      uuid references auth.users (id) on delete set null,
  callee_id      uuid references auth.users (id) on delete set null,
  video          boolean not null default false,
  status         text not null default 'ringing' check (status in ('ringing', 'accepted', 'declined', 'busy', 'missed', 'cancelled', 'ended')),
  created_at     timestamptz not null default now(),
  answered_at    timestamptz,
  ended_at       timestamptz,
  caller_hidden  boolean not null default false,
  callee_hidden  boolean not null default false
);
create index if not exists chatly_calls_caller_idx on public.chatly_calls (caller_id, created_at desc);
create index if not exists chatly_calls_callee_idx on public.chatly_calls (callee_id, created_at desc);


-- ---------------------------------------------------------------------
-- 8. Yordamchi tekshiruvlar
--    security definer: siyosatlar ichida cheksiz rekursiya bo‘lmasligi uchun.
-- ---------------------------------------------------------------------
create or replace function public.chatly_is_member(p_chat uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.chatly_members where chat_id = p_chat and user_id = auth.uid());
$$;

create or replace function public.chatly_is_group_owner(p_chat uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.chatly_members m join public.chatly_chats c on c.id = m.chat_id
    where m.chat_id = p_chat and m.user_id = auth.uid() and m.role = 'owner' and c.type = 'group'
  );
$$;

create or replace function public.chatly_is_private(p_chat uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.chatly_chats where id = p_chat and type = 'private');
$$;

-- Matn → uuid; noto‘g‘ri matnda xato emas, null
create or replace function public.chatly_uuid(p_text text)
returns uuid
language sql immutable set search_path = ''
as $$
  select case when p_text ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then p_text::uuid end;
$$;


-- ---------------------------------------------------------------------
-- 9. Jadvallarga ruxsatlar va RLS
--    Har kim faqat o‘zi a’zo bo‘lgan chatlarni ko‘radi. Chat yaratish,
--    a’zo qo‘shish, reaksiya va qo‘ng‘iroqlar — faqat funksiyalar orqali.
-- ---------------------------------------------------------------------
alter table public.chatly_chats     enable row level security;
alter table public.chatly_members   enable row level security;
alter table public.chatly_messages  enable row level security;
alter table public.chatly_reactions enable row level security;
alter table public.chatly_contacts  enable row level security;
alter table public.chatly_calls     enable row level security;

revoke all on table public.chatly_chats, public.chatly_members, public.chatly_messages,
  public.chatly_reactions, public.chatly_contacts, public.chatly_calls from anon, authenticated;

grant select, delete on table public.chatly_chats to authenticated;
grant update (name, description, avatar) on table public.chatly_chats to authenticated;
grant select, delete on table public.chatly_members to authenticated;
grant update (pinned, muted) on table public.chatly_members to authenticated;
grant select, delete on table public.chatly_messages to authenticated;
grant insert (id, chat_id, text, attachment, reply_to) on table public.chatly_messages to authenticated;
grant update (text) on table public.chatly_messages to authenticated;
grant select on table public.chatly_reactions to authenticated;
grant select, delete on table public.chatly_contacts to authenticated;
grant insert (contact_id) on table public.chatly_contacts to authenticated;
grant select on table public.chatly_calls to authenticated;

-- Chatlar
drop policy if exists "chatly_chats: read" on public.chatly_chats;
create policy "chatly_chats: read" on public.chatly_chats for select to authenticated
  using (public.chatly_is_member(id));
drop policy if exists "chatly_chats: owner updates" on public.chatly_chats;
create policy "chatly_chats: owner updates" on public.chatly_chats for update to authenticated
  using (public.chatly_is_group_owner(id)) with check (public.chatly_is_group_owner(id));
drop policy if exists "chatly_chats: owner deletes" on public.chatly_chats;
create policy "chatly_chats: owner deletes" on public.chatly_chats for delete to authenticated
  using (public.chatly_is_group_owner(id));

-- A’zolar: o‘z sozlamasini o‘zgartiradi; guruhdan o‘zi chiqadi yoki egasi chiqaradi
drop policy if exists "chatly_members: read" on public.chatly_members;
create policy "chatly_members: read" on public.chatly_members for select to authenticated
  using (public.chatly_is_member(chat_id));
drop policy if exists "chatly_members: update own" on public.chatly_members;
create policy "chatly_members: update own" on public.chatly_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "chatly_members: leave or remove" on public.chatly_members;
create policy "chatly_members: leave or remove" on public.chatly_members for delete to authenticated
  using (public.chatly_is_group_owner(chat_id) or (user_id = (select auth.uid()) and not public.chatly_is_private(chat_id)));

-- Xabarlar: o‘z xabarini tahrirlaydi. O‘chirish — muallif, guruh egasi yoki shaxsiy chatda ikkala tomon
drop policy if exists "chatly_messages: read" on public.chatly_messages;
create policy "chatly_messages: read" on public.chatly_messages for select to authenticated
  using (public.chatly_is_member(chat_id));
drop policy if exists "chatly_messages: send" on public.chatly_messages;
create policy "chatly_messages: send" on public.chatly_messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and kind = 'text' and public.chatly_is_member(chat_id));
drop policy if exists "chatly_messages: edit own" on public.chatly_messages;
create policy "chatly_messages: edit own" on public.chatly_messages for update to authenticated
  using (sender_id = (select auth.uid()) and kind = 'text' and public.chatly_is_member(chat_id))
  with check (sender_id = (select auth.uid()) and kind = 'text' and public.chatly_is_member(chat_id));
drop policy if exists "chatly_messages: delete" on public.chatly_messages;
create policy "chatly_messages: delete" on public.chatly_messages for delete to authenticated
  using (
    public.chatly_is_member(chat_id)
    and kind <> 'system'
    and (sender_id = (select auth.uid()) or public.chatly_is_private(chat_id) or public.chatly_is_group_owner(chat_id))
  );

drop policy if exists "chatly_reactions: read" on public.chatly_reactions;
create policy "chatly_reactions: read" on public.chatly_reactions for select to authenticated
  using (public.chatly_is_member(chat_id));

drop policy if exists "chatly_contacts: read own" on public.chatly_contacts;
create policy "chatly_contacts: read own" on public.chatly_contacts for select to authenticated
  using (owner_id = (select auth.uid()));
drop policy if exists "chatly_contacts: add own" on public.chatly_contacts;
create policy "chatly_contacts: add own" on public.chatly_contacts for insert to authenticated
  with check (owner_id = (select auth.uid()));
drop policy if exists "chatly_contacts: delete own" on public.chatly_contacts;
create policy "chatly_contacts: delete own" on public.chatly_contacts for delete to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "chatly_calls: read own" on public.chatly_calls;
create policy "chatly_calls: read own" on public.chatly_calls for select to authenticated
  using (caller_id = (select auth.uid()) or callee_id = (select auth.uid()));


-- ---------------------------------------------------------------------
-- 10. Triggerlar
-- ---------------------------------------------------------------------

-- Tahrirlangan vaqtni server qo‘yadi
create or replace function public.chatly_messages_before_update()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.text is distinct from old.text then
    new.edited_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists chatly_messages_edit on public.chatly_messages;
create trigger chatly_messages_edit before update on public.chatly_messages
  for each row execute function public.chatly_messages_before_update();

-- Yangi xabar: yashirilgan chat qaytadi, yozgan odam uchun chat o‘qilgan bo‘ladi
create or replace function public.chatly_messages_after_insert()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.chatly_members
     set hidden = false,
         last_read_at = case when user_id = new.sender_id then greatest(last_read_at, new.created_at) else last_read_at end
   where chat_id = new.chat_id
     and (hidden or (user_id = new.sender_id and last_read_at < new.created_at));
  return null;
end;
$$;
drop trigger if exists chatly_messages_inserted on public.chatly_messages;
create trigger chatly_messages_inserted after insert on public.chatly_messages
  for each row execute function public.chatly_messages_after_insert();

-- Guruh nomi yoki rasmi o‘zgarsa — chatda tizim xabari
create or replace function public.chatly_chats_after_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.type = 'group' and new.name is distinct from old.name then
    insert into public.chatly_messages (chat_id, sender_id, kind, meta)
    values (new.id, auth.uid(), 'system', jsonb_build_object('action', 'renamed', 'name', new.name));
  end if;
  if new.type = 'group' and new.avatar is distinct from old.avatar then
    insert into public.chatly_messages (chat_id, sender_id, kind, meta)
    values (new.id, auth.uid(), 'system', jsonb_build_object('action', 'photo'));
  end if;
  return null;
end;
$$;
drop trigger if exists chatly_chats_updated on public.chatly_chats;
create trigger chatly_chats_updated after update of name, avatar on public.chatly_chats
  for each row execute function public.chatly_chats_after_update();

-- A’zo chiqsa: bo‘sh chat o‘chadi, egasiz guruhga yangi ega tayinlanadi, tizim xabari yoziladi
create or replace function public.chatly_members_after_delete()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  chat_type text;
begin
  select type into chat_type from public.chatly_chats where id = old.chat_id;
  if chat_type is null then
    return null; -- chatning o‘zi o‘chirilyapti
  end if;

  if not exists (select 1 from public.chatly_members where chat_id = old.chat_id) then
    delete from public.chatly_chats where id = old.chat_id;
    return null;
  end if;

  if chat_type = 'group' then
    if not exists (select 1 from public.chatly_members where chat_id = old.chat_id and role = 'owner') then
      update public.chatly_members set role = 'owner'
       where chat_id = old.chat_id
         and user_id = (select user_id from public.chatly_members where chat_id = old.chat_id order by joined_at, user_id limit 1);
    end if;
    -- Hisob butunlay o‘chirilayotgan bo‘lsa xabar yozilmaydi
    if exists (select 1 from auth.users where id = old.user_id) then
      insert into public.chatly_messages (chat_id, sender_id, kind, meta)
      values (old.chat_id, auth.uid(), 'system',
        jsonb_build_object('action', case when auth.uid() = old.user_id then 'left' else 'removed' end, 'users', jsonb_build_array(old.user_id)));
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists chatly_members_deleted on public.chatly_members;
create trigger chatly_members_deleted after delete on public.chatly_members
  for each row execute function public.chatly_members_after_delete();

-- Qo‘ng‘iroq tugasa — chatga yozuv tushadi
create or replace function public.chatly_calls_after_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.status in ('ringing', 'accepted') and new.status not in ('ringing', 'accepted') then
    insert into public.chatly_messages (chat_id, sender_id, kind, meta)
    values (new.chat_id, new.caller_id, 'call', jsonb_build_object(
      'call_id', new.id,
      'video', new.video,
      'status', case when new.answered_at is not null then 'answered' else new.status end,
      'duration', case when new.answered_at is null then 0
                       else greatest(1, extract(epoch from (coalesce(new.ended_at, now()) - new.answered_at))::integer) end
    ));
  end if;
  return null;
end;
$$;
drop trigger if exists chatly_calls_updated on public.chatly_calls;
create trigger chatly_calls_updated after update of status on public.chatly_calls
  for each row execute function public.chatly_calls_after_update();


-- ---------------------------------------------------------------------
-- 11. Ilova chaqiradigan funksiyalar
-- ---------------------------------------------------------------------

-- Bitta xabar: reaksiyalari va javob berilgan xabarning qisqa nusxasi bilan
create or replace function public.chatly_message_json(m public.chatly_messages)
returns jsonb
language sql stable set search_path = ''
as $$
  select to_jsonb(m) || jsonb_build_object(
    'reactions', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', r.user_id, 'emoji', r.emoji) order by r.created_at)
      from public.chatly_reactions r where r.message_id = m.id), '[]'::jsonb),
    'reply', (
      select jsonb_build_object('id', p.id, 'chat_id', p.chat_id, 'sender_id', p.sender_id, 'kind', p.kind, 'text', left(p.text, 300),
                                'attachment', p.attachment, 'meta', p.meta, 'created_at', p.created_at)
      from public.chatly_messages p where p.id = m.reply_to and p.chat_id = m.chat_id)
  );
$$;

-- Chat tarixi, yangisidan eskisiga; p_before — sahifalash uchun
create or replace function public.chatly_messages_page(p_chat uuid, p_before timestamptz default null, p_limit integer default 50)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(public.chatly_message_json(x.m) order by (x.m).created_at desc), '[]'::jsonb)
  from (
    select m
    from public.chatly_messages m
    join public.chatly_members me on me.chat_id = m.chat_id and me.user_id = auth.uid()
    where m.chat_id = p_chat
      and (me.cleared_at is null or m.created_at > me.cleared_at)
      and (p_before is null or m.created_at < p_before)
    order by m.created_at desc
    limit least(greatest(coalesce(p_limit, 50), 1), 200)
  ) x;
$$;

-- Bitta chat to‘liq holatda (a’zolar, o‘qilmaganlar soni va so‘nggi xabarlar)
create or replace function public.chatly_chat_json(p_chat uuid, p_limit integer default 40)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select to_jsonb(c) || jsonb_build_object(
    'me', to_jsonb(me) - 'chat_id' - 'user_id',
    'members', (
      select jsonb_agg(jsonb_build_object('user_id', o.user_id, 'role', o.role, 'last_read_at', o.last_read_at) order by o.joined_at)
      from public.chatly_members o where o.chat_id = c.id),
    'unread', (
      select count(*) from public.chatly_messages x
      where x.chat_id = c.id
        and x.created_at > greatest(me.last_read_at, coalesce(me.cleared_at, me.last_read_at))
        and x.sender_id is distinct from auth.uid()),
    'messages', public.chatly_messages_page(c.id, null, p_limit)
  )
  from public.chatly_chats c
  join public.chatly_members me on me.chat_id = c.id and me.user_id = auth.uid()
  where c.id = p_chat;
$$;

-- Kompyuter o‘chib qolgani uchun "jiringlab" qolgan qo‘ng‘iroqlarni yopadi
create or replace function public.chatly_expire_calls(p_users uuid[])
returns void
language sql security definer set search_path = ''
as $$
  update public.chatly_calls set status = 'missed', ended_at = now()
  where status = 'ringing' and created_at < now() - interval '75 seconds'
    and (caller_id = any (p_users) or callee_id = any (p_users));
$$;

-- Ilova ochilganda hamma narsa bitta so‘rovda olinadi
create or replace function public.chatly_bootstrap()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Tizimga kirilmagan' using errcode = '28000';
  end if;
  perform public.chatly_expire_calls(array[uid]);

  return jsonb_build_object(
    'chats', coalesce((
      select jsonb_agg(public.chatly_chat_json(m.chat_id)) from public.chatly_members m where m.user_id = uid), '[]'::jsonb),
    'contacts', coalesce((
      select jsonb_agg(jsonb_build_object('id', k.contact_id, 'created_at', k.created_at))
      from public.chatly_contacts k where k.owner_id = uid), '[]'::jsonb),
    'calls', coalesce((
      select jsonb_agg(to_jsonb(q) order by q.created_at desc)
      from (
        select * from public.chatly_calls c
        where (c.caller_id = uid and not c.caller_hidden) or (c.callee_id = uid and not c.callee_hidden)
        order by c.created_at desc limit 100
      ) q), '[]'::jsonb),
    'profiles', coalesce((
      select jsonb_agg(to_jsonb(p) - 'updated_at')
      from public.chatly_profiles p
      where p.id in (
        select o.user_id from public.chatly_members o
          join public.chatly_members mine on mine.chat_id = o.chat_id and mine.user_id = uid
        union select k.contact_id from public.chatly_contacts k where k.owner_id = uid
        union select c.caller_id from public.chatly_calls c where c.callee_id = uid
        union select c.callee_id from public.chatly_calls c where c.caller_id = uid
      )), '[]'::jsonb)
  );
end;
$$;

-- Odam qidirish: username boshidan yoki ism ichidan (kamida 2 belgi)
create or replace function public.chatly_search_users(p_query text)
returns table (id uuid, username text, name text, bio text, avatar text, created_at timestamptz, last_seen_at timestamptz)
language sql stable set search_path = ''
as $$
  with q as (
    select regexp_replace(lower(btrim(ltrim(btrim(coalesce(p_query, '')), '@'))), '[‘’ʻʼ`´]', '''', 'g') as word
  )
  select p.id, p.username, p.name, p.bio, p.avatar, p.created_at, p.last_seen_at
  from public.chatly_profiles p, q
  where char_length(q.word) >= 2
    and p.id is distinct from auth.uid()
    and (starts_with(p.username, q.word)
      or strpos(regexp_replace(lower(p.name), '[‘’ʻʼ`´]', '''', 'g'), q.word) > 0)
  order by (p.username = q.word) desc, starts_with(p.username, q.word) desc, p.name
  limit 20;
$$;

-- Shaxsiy chatni ochadi (bo‘lmasa yaratadi)
create or replace function public.chatly_open_private_chat(p_user uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid   uuid := auth.uid();
  pair  text;
  chat  uuid;
begin
  if uid is null then
    raise exception 'Tizimga kirilmagan' using errcode = '28000';
  end if;
  if p_user is null or p_user = uid or not exists (select 1 from public.chatly_profiles where id = p_user) then
    raise exception 'Foydalanuvchi topilmadi' using errcode = 'P0002';
  end if;

  pair := least(uid::text, p_user::text) || ':' || greatest(uid::text, p_user::text);
  insert into public.chatly_chats (type, private_key, created_by) values ('private', pair, uid)
    on conflict (private_key) do nothing returning id into chat;
  if chat is null then
    select id into chat from public.chatly_chats where private_key = pair;
  end if;
  insert into public.chatly_members (chat_id, user_id) values (chat, uid), (chat, p_user) on conflict do nothing;
  update public.chatly_members set hidden = false where chat_id = chat and user_id = uid and hidden;
  return chat;
end;
$$;

create or replace function public.chatly_add_members(p_chat uuid, p_users uuid[])
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  added uuid[];
begin
  if not public.chatly_is_member(p_chat) or public.chatly_is_private(p_chat) then
    raise exception 'Guruh topilmadi' using errcode = '42501';
  end if;
  with ins as (
    insert into public.chatly_members (chat_id, user_id)
    select p_chat, p.id from public.chatly_profiles p where p.id = any (p_users)
    on conflict do nothing
    returning user_id
  )
  select array_agg(user_id) into added from ins;

  if added is null then
    return 0;
  end if;
  insert into public.chatly_messages (chat_id, sender_id, kind, meta)
  values (p_chat, auth.uid(), 'system', jsonb_build_object('action', 'added', 'users', to_jsonb(added)));
  return cardinality(added);
end;
$$;

create or replace function public.chatly_create_group(p_name text, p_description text, p_avatar text, p_members uuid[])
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid   uuid := auth.uid();
  chat  uuid;
begin
  if uid is null then
    raise exception 'Tizimga kirilmagan' using errcode = '28000';
  end if;
  insert into public.chatly_chats (type, name, description, avatar, created_by)
  values ('group', btrim(coalesce(p_name, '')), btrim(coalesce(p_description, '')), nullif(p_avatar, ''), uid)
  returning id into chat;
  insert into public.chatly_members (chat_id, user_id, role) values (chat, uid, 'owner');
  insert into public.chatly_messages (chat_id, sender_id, kind, meta)
  values (chat, uid, 'system', jsonb_build_object('action', 'created', 'name', btrim(p_name)));
  perform public.chatly_add_members(chat, p_members);
  return chat;
end;
$$;

-- p_chat bo‘lmasa — barcha chatlar
create or replace function public.chatly_mark_read(p_chat uuid default null)
returns void
language sql security definer set search_path = ''
as $$
  update public.chatly_members set last_read_at = now()
  where user_id = auth.uid() and (p_chat is null or chat_id = p_chat) and last_read_at < now();
$$;

-- Tarix faqat o‘zi uchun tozalanadi; p_hide — shaxsiy chat ro‘yxatdan ham olinadi
create or replace function public.chatly_clear_history(p_chat uuid default null, p_hide boolean default false)
returns void
language sql security definer set search_path = ''
as $$
  update public.chatly_members
     set cleared_at = now(), last_read_at = now(), hidden = hidden or (p_hide and public.chatly_is_private(chat_id))
   where user_id = auth.uid() and (p_chat is null or chat_id = p_chat);
$$;

-- Shu reaksiya turgan bo‘lsa olib tashlaydi, aks holda qo‘yadi
create or replace function public.chatly_react(p_message uuid, p_emoji text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  chat uuid;
begin
  select chat_id into chat from public.chatly_messages where id = p_message and kind = 'text';
  if chat is null or not public.chatly_is_member(chat) then
    raise exception 'Xabar topilmadi' using errcode = 'P0002';
  end if;
  delete from public.chatly_reactions where message_id = p_message and user_id = auth.uid() and emoji = p_emoji;
  if not found then
    insert into public.chatly_reactions (message_id, user_id, chat_id, emoji) values (p_message, auth.uid(), chat, p_emoji)
    on conflict (message_id, user_id) do update set emoji = excluded.emoji, created_at = now();
  end if;
end;
$$;

create or replace function public.chatly_touch_last_seen()
returns void
language sql security definer set search_path = ''
as $$
  update public.chatly_profiles set last_seen_at = now() where id = auth.uid();
$$;

create or replace function public.chatly_start_call(p_chat uuid, p_video boolean default false)
returns public.chatly_calls
language plpgsql security definer set search_path = ''
as $$
declare
  uid    uuid := auth.uid();
  other  uuid;
  c      public.chatly_calls;
begin
  if not public.chatly_is_member(p_chat) or not public.chatly_is_private(p_chat) then
    raise exception 'Qo‘ng‘iroq faqat shaxsiy chatda ishlaydi' using errcode = '42501';
  end if;
  select user_id into other from public.chatly_members where chat_id = p_chat and user_id <> uid;
  if other is null then
    raise exception 'Suhbatdosh hisobini o‘chirgan' using errcode = 'P0002';
  end if;
  perform public.chatly_expire_calls(array[uid, other]);
  insert into public.chatly_calls (chat_id, caller_id, callee_id, video)
  values (p_chat, uid, other, coalesce(p_video, false)) returning * into c;
  return c;
end;
$$;

-- Holatni o‘zgartiradi. false — kech qolindi (masalan, boshqa oynada javob berilgan)
create or replace function public.chatly_set_call_status(p_call uuid, p_status text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  uid  uuid := auth.uid();
  c    public.chatly_calls;
begin
  select * into c from public.chatly_calls where id = p_call and (caller_id = uid or callee_id = uid) for update;
  if not found then
    return false;
  end if;
  if not (
    (c.status = 'ringing' and p_status in ('accepted', 'declined', 'busy') and uid = c.callee_id) or
    (c.status = 'ringing' and p_status in ('cancelled', 'missed') and uid = c.caller_id) or
    (c.status = 'accepted' and p_status = 'ended')
  ) then
    return false;
  end if;
  update public.chatly_calls
     set status = p_status,
         answered_at = case when p_status = 'accepted' then now() else answered_at end,
         ended_at = case when p_status = 'accepted' then null else now() end
   where id = p_call;
  return true;
end;
$$;

-- Qo‘ng‘iroq yozuvini faqat o‘z ro‘yxatidan olib tashlaydi (p_call bo‘lmasa — hammasini)
create or replace function public.chatly_hide_calls(p_call uuid default null)
returns void
language sql security definer set search_path = ''
as $$
  update public.chatly_calls
     set caller_hidden = caller_hidden or caller_id is not distinct from auth.uid(),
         callee_hidden = callee_hidden or callee_id is not distinct from auth.uid()
   where (caller_id = auth.uid() or callee_id = auth.uid()) and (p_call is null or id = p_call);
$$;


-- ---------------------------------------------------------------------
-- 12. Jonli yangilanish (Supabase Realtime)
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['chatly_chats', 'chatly_members', 'chatly_messages', 'chatly_reactions', 'chatly_calls'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- Yopiq kanallar:
--   chatly:online     — kim online (hamma ko‘radi, har kim o‘zini belgilaydi)
--   chatly:chat:<id>  — "yozmoqda…" (faqat chat a’zolari)
--   chatly:call:<id>  — qo‘ng‘iroqni ulash (faqat ikki suhbatdosh)
--   chatly:user:<id>  — jadval o‘zgarishlari (faqat o‘zi tinglaydi)
create or replace function public.chatly_can_use_topic(p_topic text, p_extension text, p_write boolean)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when auth.uid() is null or p_topic is null then false
    when p_topic = 'chatly:online' then not p_write or p_extension = 'presence'
    when p_topic = 'chatly:user:' || auth.uid()::text then not p_write
    when starts_with(p_topic, 'chatly:chat:') then public.chatly_is_member(public.chatly_uuid(substr(p_topic, 13)))
    when starts_with(p_topic, 'chatly:call:') then exists (
      select 1 from public.chatly_calls c
      where c.id = public.chatly_uuid(substr(p_topic, 13)) and (c.caller_id = auth.uid() or c.callee_id = auth.uid()))
    else false
  end;
$$;

drop policy if exists "chatly: listen" on realtime.messages;
create policy "chatly: listen" on realtime.messages for select to authenticated
  using (extension in ('broadcast', 'presence') and public.chatly_can_use_topic((select realtime.topic()), extension, false));
drop policy if exists "chatly: send" on realtime.messages;
create policy "chatly: send" on realtime.messages for insert to authenticated
  with check (extension in ('broadcast', 'presence') and public.chatly_can_use_topic((select realtime.topic()), extension, true));


-- ---------------------------------------------------------------------
-- 13. Rasm va fayllar (Supabase Storage)
--    Yopiq bucket, har bir fayl 20 MB gacha. Yo‘l: <chat id>/<yuboruvchi id>/<fayl>
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('chatly-files', 'chatly-files', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "chatly-files: read" on storage.objects;
create policy "chatly-files: read" on storage.objects for select to authenticated
  using (bucket_id = 'chatly-files' and public.chatly_is_member(public.chatly_uuid((storage.foldername(name))[1])));
drop policy if exists "chatly-files: upload" on storage.objects;
create policy "chatly-files: upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'chatly-files'
    and public.chatly_is_member(public.chatly_uuid((storage.foldername(name))[1]))
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );
drop policy if exists "chatly-files: delete own" on storage.objects;
create policy "chatly-files: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'chatly-files' and (storage.foldername(name))[2] = (select auth.uid())::text);


-- ---------------------------------------------------------------------
-- 14. Funksiyalarga ruxsatlar: avval hammasi yopiladi, keyin keraklisi ochiladi
-- ---------------------------------------------------------------------
do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and starts_with(p.proname::text, 'chatly_')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end;
$$;

grant execute on function public.chatly_username_available(text) to anon, authenticated;
grant execute on function
  public.chatly_delete_own_account(),
  public.chatly_is_member(uuid),
  public.chatly_is_group_owner(uuid),
  public.chatly_is_private(uuid),
  public.chatly_uuid(text),
  public.chatly_can_use_topic(text, text, boolean),
  public.chatly_messages_page(uuid, timestamptz, integer),
  public.chatly_chat_json(uuid, integer),
  public.chatly_bootstrap(),
  public.chatly_search_users(text),
  public.chatly_open_private_chat(uuid),
  public.chatly_create_group(text, text, text, uuid[]),
  public.chatly_add_members(uuid, uuid[]),
  public.chatly_mark_read(uuid),
  public.chatly_clear_history(uuid, boolean),
  public.chatly_react(uuid, text),
  public.chatly_touch_last_seen(),
  public.chatly_start_call(uuid, boolean),
  public.chatly_set_call_status(uuid, text),
  public.chatly_hide_calls(uuid)
to authenticated;


-- PostgREST sxema keshini yangilash (yangi jadvallar darhol API’da ko‘rinsin)
notify pgrst, 'reload schema';
