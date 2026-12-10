<?php

declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

allow_methods('GET', 'POST', 'PUT', 'DELETE');

require_staff();

$db = db();
$allowedChargeTypes = ['appointment', 'admission', 'prescription', 'other'];

$fetchItem = static function (PDO $db, int $id): array {
    return fetch_one($db, <<<'SQL'
        SELECT bi.bill_item_ID, bi.bill_ID, bi.appointment_ID, bi.admission_ID,
               bi.prescription_ID, bi.unit_price, bi.quantity,
               (bi.unit_price * bi.quantity) AS line_total
        FROM Bill_item bi
        WHERE bi.bill_item_ID = ?
        SQL, [$id], 'Bill item not found.');
};

$resolveReference = static function (PDO $db, int $billId, string $chargeType, ?int $referenceId): array {
    $bill = fetch_one($db, 'SELECT bill_ID, patient_ID FROM Billing WHERE bill_ID = ?', [$billId], 'The selected bill does not exist.');

    if ($chargeType === 'other') {
        return [
            'bill' => $bill,
            'appointment_ID' => null,
            'admission_ID' => null,
            'prescription_ID' => null,
        ];
    }

    if ($referenceId === null) {
        throw new HttpError(422, 'A reference record is required for this charge type.', 'validation_error', [
            'reference_id' => 'Required.',
        ]);
    }

    if ($chargeType === 'appointment') {
        $reference = fetch_one($db, 'SELECT appointment_ID, patient_ID FROM Appointment WHERE appointment_ID = ?', [$referenceId], 'The selected appointment does not exist.');
        $referencePatient = (int) $reference['patient_ID'];
        $appointmentId = (int) $reference['appointment_ID'];
        $admissionId = null;
        $prescriptionId = null;
    } elseif ($chargeType === 'admission') {
        $reference = fetch_one($db, 'SELECT admission_ID, patient_ID FROM Admission WHERE admission_ID = ?', [$referenceId], 'The selected admission does not exist.');
        $referencePatient = (int) $reference['patient_ID'];
        $appointmentId = null;
        $admissionId = (int) $reference['admission_ID'];
        $prescriptionId = null;
    } else {
        $reference = fetch_one($db, <<<'SQL'
            SELECT pr.prescription_ID, a.patient_ID
            FROM Prescription pr
            JOIN Diagnosis dg ON dg.diagnosis_ID = pr.diagnosis_ID
            JOIN Appointment a ON a.appointment_ID = dg.appointment_ID
            WHERE pr.prescription_ID = ?
            SQL, [$referenceId], 'The selected prescription does not exist.');
        $referencePatient = (int) $reference['patient_ID'];
        $appointmentId = null;
        $admissionId = null;
        $prescriptionId = (int) $reference['prescription_ID'];
    }

    if ($referencePatient !== (int) $bill['patient_ID']) {
        throw new HttpError(
            422,
            'The selected record belongs to a different patient than this bill.',
            'patient_mismatch'
        );
    }

    return [
        'bill' => $bill,
        'appointment_ID' => $appointmentId,
        'admission_ID' => $admissionId,
        'prescription_ID' => $prescriptionId,
    ];
};

if (method() === 'GET') {
    if (isset($_GET['id'])) {
        $id = require_id();
        respond_ok(['item' => $fetchItem($db, $id)]);
    }

    $billId = query_int('bill_id');
    if ($billId === null) {
        throw new HttpError(422, 'A bill ID is required.', 'validation_error', ['bill_id' => 'Required.']);
    }

    $items = fetch_all($db, <<<'SQL'
        SELECT bill_item_ID, bill_ID, appointment_ID, admission_ID, prescription_ID,
               unit_price, quantity, (unit_price * quantity) AS line_total
        FROM Bill_item
        WHERE bill_ID = ?
        ORDER BY bill_item_ID
        SQL, [$billId]);

    respond_ok(['items' => $items]);
}

if (method() === 'POST') {
    $input = request_body();

    $billId = input_int($input, 'bill_ID', 'Bill', true, 1);
    $chargeType = input_enum($input, 'charge_type', $allowedChargeTypes, 'Charge type');
    $referenceId = input_int($input, 'reference_id', 'Reference', false, 1);
    $unitPrice = input_decimal($input, 'unit_price', 'Unit price', true, 0, 99999999.99);
    $quantity = input_int($input, 'quantity', 'Quantity', true, 1, 1000000);

    $resolved = $resolveReference($db, $billId, $chargeType, $referenceId);
    $appointmentId = $resolved['appointment_ID'];
    $admissionId = $resolved['admission_ID'];
    $prescriptionId = $resolved['prescription_ID'];

    if ($chargeType !== 'other') {
        $columnMap = [
            'appointment' => 'appointment_ID',
            'admission' => 'admission_ID',
            'prescription' => 'prescription_ID',
        ];
        $column = $columnMap[$chargeType];
        $duplicate = fetch_all(
            $db,
            "SELECT bill_item_ID FROM Bill_item WHERE bill_ID = ? AND {$column} = ? LIMIT 1",
            [$billId, $referenceId]
        );

        if ($duplicate !== []) {
            throw new HttpError(
                409,
                'This service is already charged on the selected bill.',
                'duplicate_charge'
            );
        }
    }

    $statement = $db->prepare(<<<'SQL'
        INSERT INTO Bill_item
            (bill_ID, appointment_ID, admission_ID, prescription_ID, unit_price, quantity)
        VALUES
            (:bill_ID, :appointment_ID, :admission_ID, :prescription_ID, :unit_price, :quantity)
        SQL);
    $statement->execute([
        'bill_ID' => $billId,
        'appointment_ID' => $appointmentId,
        'admission_ID' => $admissionId,
        'prescription_ID' => $prescriptionId,
        'unit_price' => $unitPrice,
        'quantity' => $quantity,
    ]);

    $id = (int) $db->lastInsertId();
    respond_ok(['item' => $fetchItem($db, $id)], 201);
}

if (method() === 'PUT') {
    $id = require_id();
    $current = fetch_one($db, 'SELECT * FROM Bill_item WHERE bill_item_ID = ?', [$id], 'Bill item not found.');
    $input = request_body();

    $unitPrice = array_key_exists('unit_price', $input)
        ? input_decimal($input, 'unit_price', 'Unit price', true, 0, 99999999.99)
        : $current['unit_price'];
    $quantity = array_key_exists('quantity', $input)
        ? input_int($input, 'quantity', 'Quantity', true, 1, 1000000)
        : $current['quantity'];

    $statement = $db->prepare('UPDATE Bill_item SET unit_price = :unit_price, quantity = :quantity WHERE bill_item_ID = :bill_item_ID');
    $statement->execute([
        'unit_price' => $unitPrice,
        'quantity' => $quantity,
        'bill_item_ID' => $id,
    ]);

    respond_ok(['item' => $fetchItem($db, $id)]);
}

if (method() === 'DELETE') {
    $id = require_id();
    fetch_one($db, 'SELECT bill_item_ID FROM Bill_item WHERE bill_item_ID = ?', [$id], 'Bill item not found.');

    $statement = $db->prepare('DELETE FROM Bill_item WHERE bill_item_ID = ?');
    $statement->execute([$id]);

    respond_ok(['deleted' => true, 'bill_item_ID' => $id]);
}

throw new HttpError(405, 'Method not allowed for this endpoint.', 'method_not_allowed');
