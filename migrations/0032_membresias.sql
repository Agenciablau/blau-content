-- Membresías: nombres, límites y precios de los planes (Basic, Pro, Business) y datos de cada suscripción (fundador, nota).
-- Los límites se muestran en la plataforma; todavía no se aplican en el Worker. Precios en euros al mes sin IVA.
UPDATE plans SET name='Basic', limits='{"brands":1,"team":1,"storage_mb":5000,"buffer":false,"collaborators":false,"price":{"list":9,"founder":6,"extra_brand":8}}' WHERE id='essential';
UPDATE plans SET name='Pro', limits='{"brands":3,"team":3,"storage_mb":10000,"buffer":true,"collaborators":true,"price":{"list":29,"founder":19,"extra_brand":7}}' WHERE id='agency';
UPDATE plans SET name='Business', limits='{"brands":6,"team":null,"storage_mb":50000,"buffer":true,"collaborators":true,"price":{"list":59,"founder":39,"extra_brand":6}}' WHERE id='agency_pro';
ALTER TABLE subscriptions ADD COLUMN founder INTEGER NOT NULL DEFAULT 0;
ALTER TABLE subscriptions ADD COLUMN note TEXT NOT NULL DEFAULT '';
