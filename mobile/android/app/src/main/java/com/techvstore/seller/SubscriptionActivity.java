package com.techvstore.seller;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import com.razorpay.Checkout;
import com.razorpay.PaymentResultListener;
import org.json.JSONObject;

/** Private host for Razorpay's subscription UI. Account access stays in the seller app. */
public class SubscriptionActivity extends Activity implements PaymentResultListener {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // Android restores the SDK activity and its result. Never start checkout twice.
        if (state != null) return;
        Intent input = getIntent();
        try {
            Checkout checkout = new Checkout();
            checkout.setKeyID(input.getStringExtra("key"));
            checkout.setImage(R.mipmap.ic_launcher_foreground);
            JSONObject options = new JSONObject()
                .put("subscription_id", input.getStringExtra("subscription"))
                .put("name", "TechVStore")
                .put("description", input.getStringExtra("name") + " monthly subscription")
                .put("currency", "INR")
                .put("amount", input.getIntExtra("amount", 0));
            checkout.open(this, options);
        } catch (Exception e) {
            setResult(RESULT_FIRST_USER);
            finish();
        }
    }

    @Override
    public void onPaymentSuccess(String paymentId) {
        // This only starts a status refresh. The signed server webhook grants the plan.
        setResult(RESULT_OK);
        finish();
    }

    @Override
    public void onPaymentError(int code, String details) {
        setResult(code == Checkout.PAYMENT_CANCELED ? RESULT_CANCELED : RESULT_FIRST_USER);
        finish();
    }
}
